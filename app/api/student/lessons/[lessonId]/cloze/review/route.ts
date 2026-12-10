import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleLesson } from "@/lib/student/lesson-access";
import { progressAfterClozePair } from "@/lib/student/cloze-scheduling";
import { addDhakaCalendarDays, isDueOnDhakaDate } from "@/lib/student/dhaka-date";

type RouteContext = {
  params: Promise<{ lessonId: string }>;
};

function normalizeAnswer(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const { lessonId } = await params;
    if (!/^[a-f\d]{24}$/i.test(lessonId)) {
      return NextResponse.json(
        { error: "Invalid lesson ID." },
        { status: 400 },
      );
    }

    const access = await getAccessibleLesson(auth.user.id, lessonId);
    if (!access.ok) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const body = await request.json().catch(() => null);
    const answers = body?.answers;
    if (
      !Array.isArray(answers) ||
      answers.length === 0 ||
      answers.length > 100 ||
      answers.some(
        (item) =>
          !item ||
          typeof item.clozeId !== "string" ||
          !/^[a-f\d]{24}$/i.test(item.clozeId) ||
          typeof item.answer !== "string" ||
          !item.answer.trim() ||
          item.answer.length > 500,
      ) ||
      new Set(answers.map((item) => item.clozeId)).size !== answers.length
    ) {
      return NextResponse.json(
        { error: "Submit the completed cloze assessment answers." },
        { status: 400 },
      );
    }

    const lessonItems = await prisma.wordListItem.findMany({
      where: { lessonId },
      select: {
        wordId: true,
        word: {
          select: {
            clozes: {
              where: { isVerified: true },
              orderBy: [{ difficultyLevel: "asc" }, { id: "asc" }],
              take: 2,
              select: { id: true },
            },
          },
        },
      },
    });
    const expectedClozeIds = lessonItems.flatMap((item) =>
      item.word.clozes.map((cloze) => cloze.id),
    );
    const submittedClozeIds = answers.map((item) => item.clozeId);
    if (
      submittedClozeIds.length !== expectedClozeIds.length ||
      new Set(submittedClozeIds).size !== submittedClozeIds.length ||
      expectedClozeIds.some((id) => !submittedClozeIds.includes(id))
    ) {
      return NextResponse.json(
        { error: "Submit every cloze question in this lesson exactly once." },
        { status: 400 },
      );
    }

    const clozes = await prisma.wordCloze.findMany({
      where: { id: { in: expectedClozeIds } },
      select: {
        id: true,
        wordId: true,
        prompt: true,
        answerText: true,
        acceptedAnswers: true,
        explanation: true,
        isVerified: true,
      },
    });

    const clozeById = new Map(clozes.map((cloze) => [cloze.id, cloze]));
    if (
      clozes.length !== expectedClozeIds.length ||
      clozes.some((cloze) => !cloze.isVerified)
    ) {
      return NextResponse.json(
        { error: "Cloze pair not found." },
        { status: 404 },
      );
    }

    const checkedAnswers = answers.map((item) => {
      const cloze = clozeById.get(item.clozeId)!;
      const acceptedAnswers = [cloze.answerText, ...cloze.acceptedAnswers].map(
        normalizeAnswer,
      );
      return {
        clozeId: cloze.id,
        wordId: cloze.wordId,
        prompt: cloze.prompt,
        answer: item.answer.trim(),
        correctAnswer: cloze.answerText,
        explanation: cloze.explanation,
        isCorrect: acceptedAnswers.includes(normalizeAnswer(item.answer)),
      };
    });

    const correctCount = checkedAnswers.filter(
      (answer) => answer.isCorrect,
    ).length;
    const now = new Date();
    const result = await prisma.$transaction(
      async (tx) => {
        const groupedAnswers = new Map<string, typeof checkedAnswers>();
        for (const answer of checkedAnswers) {
          const group = groupedAnswers.get(answer.wordId) ?? [];
          group.push(answer);
          groupedAnswers.set(answer.wordId, group);
        }

        const reviewGroups = [...groupedAnswers.entries()].filter(
          ([, group]) => group.length === 2,
        );
        const reviewWordIds = reviewGroups.map(([wordId]) => wordId);
        const existingProgressList =
          reviewWordIds.length > 0
            ? await tx.userWordProgress.findMany({
                where: {
                  userId: auth.user.id,
                  wordId: { in: reviewWordIds },
                },
              })
            : [];
        type ExistingProgress = (typeof existingProgressList)[number];
        const progressResults: Array<{
          progress: ExistingProgress;
          updateReason: string;
        }> = [];
        const progressByWordId = new Map(
          existingProgressList.map((progress) => [progress.wordId, progress]),
        );
        const dueReviewGroups = reviewGroups.filter(([wordId]) => {
          const progress = progressByWordId.get(wordId);
          return (
            !progress || (progress.box < 6 && isDueOnDhakaDate(progress.nextReviewAt, now))
          );
        });
        const answerAttempts = dueReviewGroups.flatMap(([, group]) =>
          group.map((answer) => ({
            userId: auth.user.id,
            lessonId,
            wordId: answer.wordId,
            clozeId: answer.clozeId,
            questionType: "CLOZE",
            answerText: answer.answer,
            isCorrect: answer.isCorrect,
            answeredAt: now,
          })),
        );
        if (answerAttempts.length > 0) {
          await tx.userAnswerAttempt.createMany({ data: answerAttempts });
        }

        for (const [wordId, group] of reviewGroups) {
          const existingProgress = progressByWordId.get(wordId);
          if (existingProgress && existingProgress.box >= 6) {
            progressResults.push({
              progress: existingProgress,
              updateReason: "ALREADY_MASTERED" as const,
            });
            continue;
          }
          if (existingProgress && !isDueOnDhakaDate(existingProgress.nextReviewAt, now)) {
            progressResults.push({
              progress: existingProgress,
              updateReason: "NOT_DUE" as const,
            });
            continue;
          }

          const wordCorrectCount = group.filter(
            (answer) => answer.isCorrect,
          ).length;
          const currentBox = existingProgress?.box ?? 0;
          const progression = progressAfterClozePair(
            currentBox,
            wordCorrectCount,
          );
          const nextReviewAt = addDhakaCalendarDays(now, progression.intervalDays);

          const progress = existingProgress
            ? await tx.userWordProgress.update({
                where: { userId_wordId: { userId: auth.user.id, wordId } },
                data: {
                  box: progression.box,
                  nextReviewAt,
                  lastReviewedAt: now,
                  lapses:
                    wordCorrectCount === 0
                      ? existingProgress.lapses + 1
                      : existingProgress.lapses,
                },
              })
            : await tx.userWordProgress.create({
                data: {
                  userId: auth.user.id,
                  wordId,
                  box: progression.box,
                  introducedAt: now,
                  lastReviewedAt: now,
                  nextReviewAt,
                  lapses: wordCorrectCount === 0 ? 1 : 0,
                },
              });
          progressResults.push({
            progress,
            updateReason: progression.updateReason,
          });
        }

        return { progress: progressResults };
      },
      {
        maxWait: 10_000,
        timeout: 20_000,
      },
    );

    return NextResponse.json({
      answers: checkedAnswers,
      correctCount,
      totalCount: checkedAnswers.length,
      progress: result.progress.map(({ progress, updateReason }) => ({
        wordId: progress.wordId,
        box: progress.box,
        isMastered: progress.box >= 6,
        nextReviewAt: progress.nextReviewAt,
        lapses: progress.lapses,
        updateReason,
      })),
    });
  } catch (error) {
    console.error("POST student cloze assessment error:", error);
    return NextResponse.json(
      { error: "Failed to submit cloze assessment." },
      { status: 500 },
    );
  }
}
