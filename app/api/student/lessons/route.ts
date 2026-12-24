import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getActiveRecallBacklogDays, requiresActiveRecallBeforeLesson } from "@/lib/student/active-recall-gate";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const [lessons, recallBacklogDays] = await Promise.all([prisma.lesson.findMany({
      where: {
        status: "PUBLISHED",
      },
      orderBy: [{ wordListId: "asc" }, { lessonNumber: "asc" }],
      select: {
        id: true,
        wordListId: true,
        title: true,
        description: true,
        lessonNumber: true,
        wordList: { select: { id: true, title: true, slug: true, description: true, createdAt: true } },
        programMembership: {
          select: {
            order: true,
            program: { select: { id: true, title: true, description: true, createdAt: true, megaExam: { select: { id: true, title: true, status: true } } } },
          },
        },
        _count: { select: { items: true } },
        progress: {
          where: { userId: auth.user.id },
          select: { status: true, score: true, lessonState: true, startedAt: true, completedAt: true },
        },
      },
    }), getActiveRecallBacklogDays(auth.user.id)]);

    type LessonItem = {
      id: string;
      title: string;
      description: string | null;
      lessonNumber: number;
      wordCount: number;
      status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
      score: number | null;
      progressStage: number | null;
      startedAt: Date | null;
      completedAt: Date | null;
      isCompleted: boolean;
      isUnlocked: boolean;
      isCurrent: boolean;
      requiresRecall: boolean;
      recallBacklogDays: number;
      sequence: number;
    };
    type Collection = {
      id: string;
      title: string;
      description: string | null;
      kind: "PROGRAM" | "WORD_LIST";
      createdAt: Date;
      megaExam: { id: string; title: string } | null;
      lessons: LessonItem[];
    };

    const collectionsById = new Map<string, Collection>();
    const wordListPreviousStatus = new Map<string, "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED">();
    for (const lesson of lessons) {
      const membership = lesson.programMembership;
      const kind = membership ? "PROGRAM" : "WORD_LIST";
      const id = membership?.program.id ?? lesson.wordList.id;
      const collectionKey = `${kind}:${id}`;
      if (!collectionsById.has(collectionKey)) {
        collectionsById.set(collectionKey, {
          id,
          title: membership?.program.title ?? lesson.wordList.title,
          description: membership?.program.description ?? lesson.wordList.description,
          kind,
          createdAt: membership?.program.createdAt ?? lesson.wordList.createdAt,
          megaExam: membership?.program.megaExam?.status === "READY"
            ? { id: membership.program.megaExam.id, title: membership.program.megaExam.title }
            : null,
          lessons: [],
        });
      }

      const progress = lesson.progress[0] ?? null;
      const savedState = progress?.lessonState;
      const progressStage = progress?.status === "IN_PROGRESS"
        && savedState && typeof savedState === "object" && !Array.isArray(savedState)
        && "stage" in savedState && Number.isInteger(savedState.stage)
        ? Math.min(4, Math.max(0, Number(savedState.stage)))
        : null;

      const lessonStatus = progress?.status ?? "NOT_STARTED";
      const isUnlocked = membership
        ? false
        : !wordListPreviousStatus.has(lesson.wordListId) || wordListPreviousStatus.get(lesson.wordListId) === "COMPLETED";

      collectionsById.get(collectionKey)!.lessons.push({
        id: lesson.id,
        title: lesson.title,
        description: lesson.description,
        lessonNumber: membership?.order ?? lesson.lessonNumber,
        wordCount: lesson._count.items,
        status: lessonStatus,
        score: progress?.score ?? null,
        progressStage,
        startedAt: progress?.startedAt ?? null,
        completedAt: progress?.completedAt ?? null,
        isCompleted: progress?.status === "COMPLETED",
        isUnlocked,
        isCurrent: isUnlocked && lessonStatus !== "COMPLETED",
        requiresRecall: isUnlocked && requiresActiveRecallBeforeLesson(recallBacklogDays, lessonStatus),
        recallBacklogDays,
        sequence: membership?.order ?? lesson.lessonNumber,
      });
      wordListPreviousStatus.set(lesson.wordListId, lessonStatus);
    }

    const collections = [...collectionsById.values()]
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime() || left.title.localeCompare(right.title))
      .map((collection) => {
        collection.lessons.sort((left, right) => left.sequence - right.sequence);
        collection.lessons.forEach((lesson, index) => {
          if (collection.kind === "PROGRAM") {
            lesson.isUnlocked = index === 0 || collection.lessons[index - 1]?.isCompleted === true;
            lesson.isCurrent = lesson.isUnlocked && !lesson.isCompleted;
            lesson.requiresRecall = lesson.isUnlocked && requiresActiveRecallBeforeLesson(recallBacklogDays, lesson.status);
          }
        });
        const completedLessons = collection.lessons.filter((lesson) => lesson.isCompleted).length;
        const totalLessons = collection.lessons.length;
        const totalWords = collection.lessons.reduce((total, lesson) => total + lesson.wordCount, 0);
        return {
          ...collection,
          stats: {
            totalLessons,
            completedLessons,
            totalWords,
            completionPercentage: totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0,
          },
          currentLesson: collection.lessons.find((lesson) => lesson.isCurrent) ?? null,
        };
      });

    const continueLesson = collections
      .map((collection) => ({ collectionTitle: collection.title, lesson: collection.currentLesson }))
      .find((collection) => collection.lesson !== null) ?? null;

    return NextResponse.json({ collections, continueLesson });
  } catch (error) {
    console.error("GET STUDENT LESSONS ERROR:", error);
    return NextResponse.json({ error: "Failed to fetch lessons." }, { status: 500 });
  }
}
