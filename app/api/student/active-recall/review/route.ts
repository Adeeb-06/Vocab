import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { progressAfterClozePair } from "@/lib/student/cloze-scheduling";
import { addDhakaCalendarDays, isDueOnDhakaDate } from "@/lib/student/dhaka-date";
import { getActiveRecallSessionCollection } from "@/lib/student/active-recall-store";

type SnapshotItem = { wordId: string; box: number; clozeIds: string[] };

function normalize(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function parseSnapshot(value: unknown): SnapshotItem[] {
  if (!Array.isArray(value)) return [];
  return (value as unknown as unknown[]).filter((candidate): candidate is SnapshotItem => {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return false;
    const item = candidate as Record<string, unknown>;
    return typeof item.wordId === "string" && Number.isInteger(item.box)
      && Array.isArray(item.clozeIds) && item.clozeIds.length === 2
      && item.clozeIds.every((id: unknown) => typeof id === "string");
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const answers = body?.answers;
    const sessionId = body?.sessionId;
    if (typeof sessionId !== "string" || !/^[a-f\d]{24}$/i.test(sessionId)
      || !Array.isArray(answers) || answers.length === 0 || answers.length > 2000
      || answers.some((item) => !item || typeof item.clozeId !== "string"
        || !/^[a-f\d]{24}$/i.test(item.clozeId)
        || typeof item.answer !== "string" || !item.answer.trim() || item.answer.length > 500)
      || new Set(answers.map((item) => item.clozeId)).size !== answers.length) {
      return NextResponse.json({ error: "Submit the completed active recall answers." }, { status: 400 });
    }

    const userId = new ObjectId(auth.user.id);
    const sessions = await getActiveRecallSessionCollection();
    const session = await sessions.findOne({ userId });
    if (!session || session._id.toHexString() !== sessionId || session.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Start today’s active recall before submitting answers." }, { status: 409 });
    }
    const snapshot = parseSnapshot(session.reviewSnapshot);
    const expectedIds = snapshot.flatMap((item) => item.clozeIds);
    const submittedIds = answers.map((item) => item.clozeId);
    if (expectedIds.length !== submittedIds.length || expectedIds.some((id) => !submittedIds.includes(id))) {
      return NextResponse.json({ error: "Submit each active recall cloze exactly once." }, { status: 400 });
    }

    const [progressRows, clozes] = await Promise.all([
      prisma.userWordProgress.findMany({
        where: { userId: auth.user.id, wordId: { in: snapshot.map((item) => item.wordId) } },
      }),
      prisma.wordCloze.findMany({
        where: { id: { in: expectedIds }, isVerified: true },
        select: {
          id: true,
          wordId: true,
          prompt: true,
          answerText: true,
          acceptedAnswers: true,
          explanation: true,
        },
      }),
    ]);
    if (clozes.length !== expectedIds.length) {
      return NextResponse.json({ error: "Some review questions are no longer available." }, { status: 409 });
    }
    const progressByWord = new Map(progressRows.map((item) => [item.wordId, item]));
    if (snapshot.some((item) => {
      const progress = progressByWord.get(item.wordId);
      return !progress || progress.box !== item.box || progress.box >= 6
        || !isDueOnDhakaDate(progress.nextReviewAt, new Date());
    })) {
      return NextResponse.json({ error: "Your active recall words changed. Reload the session and continue." }, { status: 409 });
    }

    const clozeById = new Map(clozes.map((item) => [item.id, item]));
    const checkedAnswers = answers.map((item) => {
      const cloze = clozeById.get(item.clozeId)!;
      return {
        clozeId: cloze.id,
        wordId: cloze.wordId,
        prompt: cloze.prompt,
        answer: item.answer.trim(),
        correctAnswer: cloze.answerText,
        explanation: cloze.explanation,
        isCorrect: [cloze.answerText, ...cloze.acceptedAnswers]
          .map(normalize).includes(normalize(item.answer)),
      };
    });
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const latestProgress = await tx.userWordProgress.findMany({
        where: { userId: auth.user.id, wordId: { in: snapshot.map((item) => item.wordId) } },
      });
      const latestByWord = new Map(latestProgress.map((item) => [item.wordId, item]));
      if (snapshot.some((item) => {
        const progress = latestByWord.get(item.wordId);
        return !progress || progress.box !== item.box || progress.box >= 6
          || !isDueOnDhakaDate(progress.nextReviewAt, now);
      })) throw new Error("ACTIVE_RECALL_WORDS_CHANGED");

      const attempts = await tx.userAnswerAttempt.findMany({
        where: { userId: auth.user.id, wordId: { in: snapshot.map((item) => item.wordId) } },
        orderBy: { answeredAt: "desc" },
        select: { wordId: true, lessonId: true },
      });
      const lessonByWord = new Map<string, string>();
      for (const attempt of attempts) {
        if (!lessonByWord.has(attempt.wordId)) lessonByWord.set(attempt.wordId, attempt.lessonId);
      }

      for (const item of snapshot) {
        const group = checkedAnswers.filter((answer) => answer.wordId === item.wordId);
        const correctCount = group.filter((answer) => answer.isCorrect).length;
        const progression = progressAfterClozePair(item.box, correctCount);
        const current = latestByWord.get(item.wordId)!;
        const reviewedAt = new Date();
        await tx.userWordProgress.update({
          where: { userId_wordId: { userId: auth.user.id, wordId: item.wordId } },
          data: {
            box: progression.box,
            nextReviewAt: addDhakaCalendarDays(reviewedAt, progression.intervalDays),
            lastReviewedAt: reviewedAt,
            lapses: correctCount === 0 ? current.lapses + 1 : current.lapses,
          },
        });
        const lessonId = lessonByWord.get(item.wordId);
        if (lessonId) {
          await tx.userAnswerAttempt.createMany({
            data: group.map((answer) => ({
              userId: auth.user.id,
              lessonId,
              wordId: item.wordId,
              clozeId: answer.clozeId,
              questionType: "ACTIVE_RECALL_CLOZE",
              answerText: answer.answer,
              isCorrect: answer.isCorrect,
              answeredAt: reviewedAt,
            })),
          });
        }
      }

    }, { maxWait: 10_000, timeout: 20_000 });

    await sessions.updateOne({
      userId,
      _id: new ObjectId(sessionId),
      status: "IN_PROGRESS",
    }, {
      $set: {
        status: "COMPLETED",
        completedAt: now,
        sessionState: {
          stage: 2,
          learningIndex: 0,
          clozeIndex: expectedIds.length,
          clozeAnswers: [],
          clozeAnswer: "",
          clozeResult: null,
        },
        updatedAt: now,
      },
    });

    return NextResponse.json({
      answers: checkedAnswers,
      correctCount: checkedAnswers.filter((item) => item.isCorrect).length,
      totalCount: checkedAnswers.length,
    });
  } catch (error) {
    if (error instanceof Error && error.message === "ACTIVE_RECALL_WORDS_CHANGED") {
      return NextResponse.json({ error: "Your active recall words changed. Reload the session and continue." }, { status: 409 });
    }
    console.error("POST student active recall review error:", error);
    return NextResponse.json({ error: "Could not submit today’s active recall." }, { status: 500 });
  }
}
