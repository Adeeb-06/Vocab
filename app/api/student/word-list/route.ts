import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type SavedLessonState = {
  stage?: unknown;
  practiceRetryMisses?: unknown;
  practiceClearedWordIds?: unknown;
  clozeAnswers?: unknown;
};

function asState(value: unknown): SavedLessonState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as SavedLessonState;
}

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const lessons = await prisma.lesson.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ wordListId: "asc" }, { lessonNumber: "asc" }],
      select: {
        id: true,
        title: true,
        lessonNumber: true,
        wordListId: true,
        wordList: { select: { title: true } },
        programMembership: {
          select: { programId: true, order: true, program: { select: { title: true } } },
        },
        progress: {
          where: { userId: auth.user.id },
          select: { status: true, lessonState: true },
        },
        items: {
          orderBy: [{ lessonOrder: "asc" }, { order: "asc" }],
          where: { word: { isActive: true } },
          select: {
            word: {
              select: {
                id: true,
                word: true,
                senses: { select: { partOfSpeech: true, meaningEn: true, meaningBn: true } },
                clozes: { where: { isVerified: true }, select: { id: true } },
              },
            },
          },
        },
      },
    });

    const groups = new Map<string, typeof lessons>();
    for (const lesson of lessons) {
      const key = lesson.programMembership
        ? `program:${lesson.programMembership.programId}`
        : `word-list:${lesson.wordListId}`;
      const group = groups.get(key) ?? [];
      group.push(lesson);
      groups.set(key, group);
    }

    const unlockedLessonIds = new Set<string>();
    const availableLessons = [...lessons]
      .sort((left, right) => {
        const leftTitle = left.programMembership?.program.title ?? left.wordList.title;
        const rightTitle = right.programMembership?.program.title ?? right.wordList.title;
        return leftTitle.localeCompare(rightTitle)
          || (left.programMembership?.order ?? left.lessonNumber) - (right.programMembership?.order ?? right.lessonNumber);
      });

    for (const group of groups.values()) {
      group.sort((left, right) => (left.programMembership?.order ?? left.lessonNumber) - (right.programMembership?.order ?? right.lessonNumber));
      group.forEach((lesson, index) => {
        if (index === 0 || group[index - 1]?.progress[0]?.status === "COMPLETED") {
          unlockedLessonIds.add(lesson.id);
        }
      });
    }

    const wordItems = availableLessons
      .filter((lesson) => unlockedLessonIds.has(lesson.id))
      .flatMap((lesson) => lesson.items.map(({ word }) => ({
        lesson,
        word,
      })));

    const wordIds = [...new Set(wordItems.map(({ word }) => word.id))];
    const wordProgress = wordIds.length
      ? await prisma.userWordProgress.findMany({
          where: { userId: auth.user.id, wordId: { in: wordIds } },
          select: { wordId: true, box: true, nextReviewAt: true, lastReviewedAt: true },
        })
      : [];
    const progressByWordId = new Map(wordProgress.map((progress) => [progress.wordId, progress]));

    const accessibleLessons = availableLessons.filter(({ id }) => unlockedLessonIds.has(id));
    const practiceClearedWordIds = new Set<string>();
    const practiceStateLessonByWordId = new Map<string, string>();
    for (const lesson of accessibleLessons) {
      const state = asState(lesson.progress[0]?.lessonState);
      if (!state || !Array.isArray(state.practiceClearedWordIds)) continue;
      for (const wordId of state.practiceClearedWordIds) {
        if (typeof wordId !== "string") continue;
        practiceClearedWordIds.add(wordId);
        practiceStateLessonByWordId.set(wordId, lesson.id);
      }
    }

    const practiceReasons = new Map<string, Set<"practice" | "cloze">>();
    const addReason = (wordId: string, reason: "practice" | "cloze", lessonId: string) => {
      if (practiceClearedWordIds.has(wordId)) return;
      const reasons = practiceReasons.get(wordId) ?? new Set<"practice" | "cloze">();
      reasons.add(reason);
      practiceReasons.set(wordId, reasons);
      if (!practiceStateLessonByWordId.has(wordId)) practiceStateLessonByWordId.set(wordId, lessonId);
    };

    for (const lesson of accessibleLessons) {
      const state = asState(lesson.progress[0]?.lessonState);
      if (!state) continue;

      const lessonProgressedPastPractice = lesson.progress[0]?.status === "COMPLETED"
        || (typeof state.stage === "number" && state.stage >= 2);
      if (lessonProgressedPastPractice && Array.isArray(state.practiceRetryMisses)) {
        for (const wordId of state.practiceRetryMisses) {
          if (typeof wordId === "string") addReason(wordId, "practice", lesson.id);
        }
      }

      if (Array.isArray(state.clozeAnswers)) {
        const wordIdByClozeId = new Map(
          lesson.items.flatMap(({ word }) => word.clozes.map(({ id }) => [id, word.id] as const)),
        );
        const missesByWord = new Map<string, number>();
        const checkedAnswers = state.clozeAnswers.filter((item) => item && typeof item === "object" && !Array.isArray(item)) as Array<{ id?: unknown; isCorrect?: unknown; correctAnswer?: unknown }>;
        const hasFinalClozeAssessment = checkedAnswers.length > 0 && checkedAnswers.every((answer) => typeof answer.correctAnswer === "string" && answer.correctAnswer.length > 0);
        if (!hasFinalClozeAssessment) continue;
        for (const item of checkedAnswers) {
          if (typeof item.id !== "string" || item.isCorrect !== false) continue;
          const wordId = wordIdByClozeId.get(item.id);
          if (wordId) missesByWord.set(wordId, (missesByWord.get(wordId) ?? 0) + 1);
        }
        for (const [wordId, misses] of missesByWord) {
          if (misses >= 2) addReason(wordId, "cloze", lesson.id);
        }
      }
    }

    const seenWords = new Set<string>();
    const words = wordItems.flatMap(({ lesson, word }) => {
      if (seenWords.has(word.id)) return [];
      seenWords.add(word.id);
      const progress = progressByWordId.get(word.id);
      const box = Math.min(6, Math.max(0, progress?.box ?? 0));
      const collectionTitle = lesson.programMembership?.program.title ?? lesson.wordList.title;
      const reasons = [...(practiceReasons.get(word.id) ?? [])];
      return [{
        id: word.id,
        word: word.word,
        meaningEn: word.senses[0]?.meaningEn ?? "",
        meaningBn: word.senses[0]?.meaningBn ?? "",
        partOfSpeech: word.senses[0]?.partOfSpeech ?? "",
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        collectionTitle,
        lessonNumber: lesson.programMembership?.order ?? lesson.lessonNumber,
        box,
        nextReviewAt: progress?.nextReviewAt?.toISOString() ?? null,
        lastReviewedAt: progress?.lastReviewedAt?.toISOString() ?? null,
        practiceReasons: reasons,
        practiceCompleted: practiceClearedWordIds.has(word.id),
        practiceStateLessonId: practiceStateLessonByWordId.get(word.id) ?? null,
      }];
    });

    const summary = {
      total: words.length,
      notLearned: words.filter(({ box }) => box === 0).length,
      learned: words.filter(({ box }) => box === 1).length,
      recalling: words.filter(({ box }) => box >= 2 && box <= 4).length,
      mastery: words.filter(({ box }) => box >= 5).length,
      needsPractice: words.filter(({ practiceReasons }) => practiceReasons.length > 0).length,
      practiceCompleted: words.filter(({ practiceCompleted }) => practiceCompleted).length,
    };

    return NextResponse.json({ words, summary });
  } catch (error) {
    console.error("GET student word list error:", error);
    return NextResponse.json({ error: "Could not load your word list." }, { status: 500 });
  }
}
