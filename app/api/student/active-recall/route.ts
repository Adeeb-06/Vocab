import { NextRequest, NextResponse, connection } from "next/server";
import { ObjectId } from "mongodb";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDhakaCalendarDays, getDhakaDateKey, isDueOnDhakaDate } from "@/lib/student/dhaka-date";
import { getActiveRecallSessionCollection, type ActiveRecallSessionRecord } from "@/lib/student/active-recall-store";
import type { ActiveRecallState } from "@/lib/student/active-recall";

const CHOICE_PATTERNS = new Set(["multiple_choice", "collocation_blank", "sentence_blank"]);
type SnapshotItem = { wordId: string; box: number; clozeIds: string[] };

function normalized(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

function hash(value: string) {
  let valueHash = 2166136261;
  for (const character of value) valueHash = Math.imul(valueHash ^ character.charCodeAt(0), 16777619);
  return valueHash >>> 0;
}

function configuredHint(config: unknown) {
  if (!config || typeof config !== "object" || Array.isArray(config)) return null;
  const hint = (config as Record<string, unknown>).hint;
  return typeof hint === "string" && hint.trim() ? hint.trim() : null;
}

function snapshotFor(records: Array<{ wordId: string; box: number; word: { clozes: Array<{ id: string }> } }>): SnapshotItem[] {
  return records.flatMap((record) => {
    const offset = record.box <= 2 ? record.box * 2 : 0;
    const clozes = record.word.clozes.slice(offset, offset + 2);
    return clozes.length === 2
      ? [{ wordId: record.wordId, box: record.box, clozeIds: clozes.map((item) => item.id) }]
      : [];
  });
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

function safeState(value: unknown, wordCount: number, snapshot: SnapshotItem[]): ActiveRecallState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Record<string, unknown>;
  const allowedIds = new Set(snapshot.flatMap((item) => item.clozeIds));
  const answers = Array.isArray(source.clozeAnswers)
    ? source.clozeAnswers.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object" && !Array.isArray(item)
          && typeof item.id === "string" && allowedIds.has(item.id)
          && typeof item.answer === "string"),
      )
    : [];
  return {
    stage: source.stage === 1 || source.stage === 2 ? source.stage : 0,
    learningIndex: Number.isInteger(source.learningIndex)
      ? Math.min(Math.max(Number(source.learningIndex), 0), Math.max(wordCount - 1, 0))
      : 0,
    clozeIndex: Number.isInteger(source.clozeIndex)
      ? Math.min(Math.max(Number(source.clozeIndex), 0), snapshot.length * 2)
      : 0,
    clozeWordListUses: Number.isInteger(source.clozeWordListUses)
      ? Math.min(Math.max(Number(source.clozeWordListUses), 0), 5)
      : 0,
    clozeAnswers: answers as unknown as ActiveRecallState["clozeAnswers"],
    clozeAnswer: typeof source.clozeAnswer === "string" ? source.clozeAnswer.slice(0, 500) : "",
    clozeResult: source.clozeResult && typeof source.clozeResult === "object"
      ? source.clozeResult as ActiveRecallState["clozeResult"]
      : null,
  };
}

async function updateSession(
  sessions: Awaited<ReturnType<typeof getActiveRecallSessionCollection>>,
  userId: ObjectId,
  values: Partial<ActiveRecallSessionRecord>,
) {
  await sessions.updateOne({ userId }, { $set: { ...values, updatedAt: new Date() } });
  const session = await sessions.findOne({ userId });
  if (!session) throw new Error("Active recall session disappeared while saving.");
  return session;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const now = new Date();
    const today = getDhakaDateKey(now);
    const nextDay = addDhakaCalendarDays(now, 1);
    const userId = new ObjectId(auth.user.id);
    const sessions = await getActiveRecallSessionCollection();
    const [loadedSession, progress, futureProgress] = await Promise.all([
      sessions.findOne({ userId }),
      prisma.userWordProgress.findMany({
        where: { userId: auth.user.id, box: { lt: 6 }, nextReviewAt: { lt: nextDay } },
        orderBy: [{ nextReviewAt: "asc" }, { wordId: "asc" }],
        select: {
          wordId: true,
          box: true,
          nextReviewAt: true,
          word: {
            select: {
              id: true,
              word: true,
              ipa: true,
              audioUrl: true,
              difficulty: true,
              senses: {
                select: {
                  id: true,
                  partOfSpeech: true,
                  meaningEn: true,
                  meaningBn: true,
                  synonyms: true,
                  antonyms: true,
                  collocations: true,
                  examples: { select: { id: true, sentence: true } },
                },
              },
              clozes: {
                where: { isVerified: true },
                orderBy: [{ difficultyLevel: "asc" }, { id: "asc" }],
                select: {
                  id: true,
                  pattern: true,
                  prompt: true,
                  answerText: true,
                  acceptedAnswers: true,
                  config: true,
                  difficultyLevel: true,
                  sense: { select: { partOfSpeech: true } },
                },
              },
            },
          },
        },
      }),
      prisma.userWordProgress.findMany({
        where: { userId: auth.user.id, box: { lt: 6 }, nextReviewAt: { gte: nextDay } },
        orderBy: [{ nextReviewAt: "asc" }, { wordId: "asc" }],
        select: { nextReviewAt: true },
      }),
    ]);
    let session = loadedSession;
    const dueRecords = progress;
    const currentSnapshot = snapshotFor(dueRecords);
    const futureCounts = new Map<string, number>();
    for (const item of futureProgress) {
      const date = getDhakaDateKey(item.nextReviewAt);
      futureCounts.set(date, (futureCounts.get(date) ?? 0) + 1);
    }
    const upcoming = [...futureCounts.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, wordCount]) => ({ date, wordCount }));

    if (!session) {
      await sessions.updateOne(
        { userId },
        { $setOnInsert: {
          _id: new ObjectId(),
          userId,
          dateKey: today,
          status: "NOT_STARTED",
          wordIds: currentSnapshot.map((item) => item.wordId),
          reviewSnapshot: currentSnapshot,
          sessionState: null,
          startedAt: null,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        } },
        { upsert: true },
      );
      session = await sessions.findOne({ userId });
      if (!session) throw new Error("Could not create today’s active recall session.");
    } else if (session.status === "IN_PROGRESS") {
      const savedSnapshot = parseSnapshot(session.reviewSnapshot);
      const dueIds = new Set(dueRecords.map((item) => item.wordId));
      if (savedSnapshot.some((item) => !dueIds.has(item.wordId))) {
        const savedProgress = await prisma.userWordProgress.findMany({
          where: { userId: auth.user.id, wordId: { in: savedSnapshot.map((item) => item.wordId) } },
          select: { wordId: true, box: true, nextReviewAt: true },
        });
        const progressById = new Map(savedProgress.map((item) => [item.wordId, item]));
        const assessmentWasApplied = savedSnapshot.every((item) => {
          const current = progressById.get(item.wordId);
          return !current || current.box !== item.box || !isDueOnDhakaDate(current.nextReviewAt, now);
        });
        if (assessmentWasApplied) {
          session = await updateSession(sessions, userId, {
            status: "COMPLETED",
            completedAt: now,
          });
        }
      }
    } else if (session.dateKey !== today) {
      session = await updateSession(sessions, userId, {
        dateKey: today,
        status: "NOT_STARTED",
        wordIds: currentSnapshot.map((item) => item.wordId),
        reviewSnapshot: currentSnapshot,
        sessionState: null,
        startedAt: null,
        completedAt: null,
      });
    } else if (session.status === "COMPLETED") {
      const existingIds = new Set(session.wordIds);
      const newRecords = dueRecords.filter((item) => !existingIds.has(item.wordId));
      if (newRecords.length) {
        const newSnapshot = snapshotFor(newRecords);
        session = await updateSession(sessions, userId, {
          status: "NOT_STARTED",
          wordIds: newSnapshot.map((item) => item.wordId),
          reviewSnapshot: newSnapshot,
          sessionState: null,
          startedAt: null,
          completedAt: null,
        });
      }
    } else {
      session = await updateSession(sessions, userId, {
        wordIds: currentSnapshot.map((item) => item.wordId),
        reviewSnapshot: currentSnapshot,
      });
    }

    const snapshot = parseSnapshot(session.reviewSnapshot);
    const recordById = new Map(dueRecords.map((item) => [item.wordId, item]));
    const reviewRecords = snapshot.flatMap((item) => {
      const record = recordById.get(item.wordId);
      return record ? [{ item, record }] : [];
    });
    const needsOptions = reviewRecords.some(({ item, record }) =>
      item.clozeIds.some((id) => {
        const cloze = record.word.clozes.find((value) => value.id === id);
        return cloze ? CHOICE_PATTERNS.has(cloze.pattern) : false;
      }),
    );
    const choicesPool = needsOptions
      ? await prisma.wordCloze.findMany({
          where: { isVerified: true },
          take: 500,
          select: { wordId: true, answerText: true, acceptedAnswers: true },
        })
      : [];

    const words = reviewRecords.map(({ item, record }) => ({
      ...record.word,
      clozes: item.clozeIds.flatMap((id) => {
        const cloze = record.word.clozes.find((value) => value.id === id);
        if (!cloze) return [];
        const valid = new Set([cloze.answerText, ...cloze.acceptedAnswers].map(normalized));
        const distractors = new Map<string, string>();
        if (CHOICE_PATTERNS.has(cloze.pattern)) {
          for (const candidate of choicesPool) {
            if (candidate.wordId === item.wordId) continue;
            for (const answer of [candidate.answerText, ...candidate.acceptedAnswers]) {
              const key = normalized(answer);
              if (key && !valid.has(key)) distractors.set(key, answer.trim());
            }
          }
          for (const other of reviewRecords) {
            if (other.item.wordId !== item.wordId && !valid.has(normalized(other.record.word.word))) {
              distractors.set(normalized(other.record.word.word), other.record.word.word);
            }
          }
        }
        const options = CHOICE_PATTERNS.has(cloze.pattern)
          ? [cloze.answerText, ...[...distractors.values()]
              .sort((a, b) => hash(id + a) - hash(id + b) || a.localeCompare(b)).slice(0, 3)]
              .sort((a, b) => hash(id + a + "option") - hash(id + b + "option"))
          : [];
        const firstLetter = cloze.answerText.trim().charAt(0);
        const hint = cloze.pattern === "meaning_blank"
          ? configuredHint(cloze.config) ?? ([
              cloze.sense.partOfSpeech ? "Part of speech: " + cloze.sense.partOfSpeech : null,
              firstLetter ? "Starts with “" + firstLetter.toLocaleUpperCase() + "”" : null,
            ].filter(Boolean).join(" · ") || null)
          : null;
        return [{ id, pattern: cloze.pattern, prompt: cloze.prompt, difficultyLevel: cloze.difficultyLevel, options, hint }];
      }),
    }));

    return NextResponse.json({
      today,
      session: {
        id: session._id.toHexString(),
        dateKey: session.dateKey,
        status: session.status,
        state: safeState(session.sessionState, words.length, snapshot),
        completedAt: session.completedAt,
      },
      words,
      upcoming,
      unavailableWordCount: session.status === "IN_PROGRESS"
        ? 0
        : Math.max(0, dueRecords.length - snapshot.length),
    });
  } catch (error) {
    console.error("GET student active recall error:", error);
    return NextResponse.json({ error: "Could not load today’s active recall session." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const sessionId = body?.sessionId;
    const state = body?.state;
    if (typeof sessionId !== "string" || !/^[a-f\d]{24}$/i.test(sessionId)
      || !state || typeof state !== "object" || Array.isArray(state)
      || ![0, 1].includes(state.stage)
      || !Number.isInteger(state.learningIndex) || state.learningIndex < 0
      || !Number.isInteger(state.clozeIndex) || state.clozeIndex < 0
      || !Number.isInteger(state.clozeWordListUses) || state.clozeWordListUses < 0 || state.clozeWordListUses > 5
      || !Array.isArray(state.clozeAnswers) || state.clozeAnswers.length > 2000
      || typeof state.clozeAnswer !== "string" || state.clozeAnswer.length > 500) {
      return NextResponse.json({ error: "Invalid active recall progress." }, { status: 400 });
    }

    const userId = new ObjectId(auth.user.id);
    const sessions = await getActiveRecallSessionCollection();
    const session = await sessions.findOne({ userId });
    if (session && session._id.toHexString() !== sessionId) {
      return NextResponse.json({ error: "This active recall session is no longer current." }, { status: 409 });
    }
    if (!session || session.status === "COMPLETED") {
      return NextResponse.json({ status: session?.status ?? "NOT_STARTED" });
    }
    const allowedIds = new Set(parseSnapshot(session.reviewSnapshot).flatMap((item) => item.clozeIds));
    const clozeAnswers = state.clozeAnswers.filter((answer: unknown) =>
      Boolean(answer && typeof answer === "object" && !Array.isArray(answer)
        && typeof (answer as Record<string, unknown>).id === "string"
        && allowedIds.has((answer as Record<string, string>).id)
        && typeof (answer as Record<string, unknown>).answer === "string"),
    );
    const safeAnswers = clozeAnswers.map((answer: Record<string, unknown>) => ({
      id: answer.id,
      prompt: typeof answer.prompt === "string" ? answer.prompt.slice(0, 2000) : "",
      answer: (answer.answer as string).slice(0, 500),
      correctAnswer: typeof answer.correctAnswer === "string" ? answer.correctAnswer.slice(0, 500) : "",
      explanation: typeof answer.explanation === "string" ? answer.explanation.slice(0, 1000) : null,
      isCorrect: answer.isCorrect === true,
    }));
    const rawResult = state.clozeResult && typeof state.clozeResult === "object"
      ? state.clozeResult as Record<string, unknown>
      : null;
    const safeResult = rawResult && typeof rawResult.id === "string" && allowedIds.has(rawResult.id)
      ? {
          id: rawResult.id,
          prompt: typeof rawResult.prompt === "string" ? rawResult.prompt.slice(0, 2000) : "",
          answer: typeof rawResult.answer === "string" ? rawResult.answer.slice(0, 500) : "",
          correctAnswer: typeof rawResult.correctAnswer === "string" ? rawResult.correctAnswer.slice(0, 500) : "",
          explanation: typeof rawResult.explanation === "string" ? rawResult.explanation.slice(0, 1000) : null,
          isCorrect: rawResult.isCorrect === true,
        }
      : null;
    const safe = {
      stage: state.stage,
      learningIndex: Math.min(state.learningIndex, Math.max(session.wordIds.length - 1, 0)),
      clozeIndex: Math.min(state.clozeIndex, allowedIds.size),
      clozeAnswers: safeAnswers,
      clozeAnswer: state.clozeAnswer,
      clozeResult: safeResult,
    };
    const saved = await sessions.updateOne({
      userId,
      _id: new ObjectId(sessionId),
      status: { $in: ["NOT_STARTED", "IN_PROGRESS"] },
    }, {
      $set: {
        sessionState: safe,
        status: "IN_PROGRESS",
        startedAt: session.startedAt ?? new Date(),
        updatedAt: new Date(),
      },
    });
    if (saved.matchedCount === 0) {
      return NextResponse.json({ error: "This active recall session is no longer editable." }, { status: 409 });
    }
    return NextResponse.json({ status: "IN_PROGRESS" });
  } catch (error) {
    console.error("PATCH student active recall progress error:", error);
    return NextResponse.json({ error: "Could not save active recall progress." }, { status: 500 });
  }
}
