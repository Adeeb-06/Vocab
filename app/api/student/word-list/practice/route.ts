import { NextRequest, NextResponse, connection } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleLesson } from "@/lib/student/lesson-access";

type SavedState = {
  practiceRetryMisses?: unknown;
  practiceClearedWordIds?: unknown;
  clozeAnswers?: unknown;
};

export async function PATCH(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => null);
    const { lessonId, wordId, done } = body ?? {};
    if (
      typeof lessonId !== "string" || !/^[a-f\d]{24}$/i.test(lessonId) ||
      typeof wordId !== "string" || !/^[a-f\d]{24}$/i.test(wordId) ||
      typeof done !== "boolean"
    ) {
      return NextResponse.json({ error: "Invalid practice status update." }, { status: 400 });
    }

    const access = await getAccessibleLesson(auth.user.id, lessonId);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

    const [progress, item] = await Promise.all([
      prisma.userLessonProgress.findUnique({
        where: { userId_lessonId: { userId: auth.user.id, lessonId } },
        select: { lessonState: true },
      }),
      prisma.wordListItem.findFirst({
        where: { lessonId, wordId },
        select: {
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
      }),
    ]);

    if (!progress || !progress.lessonState || typeof progress.lessonState !== "object" || Array.isArray(progress.lessonState)) {
      return NextResponse.json({ error: "No saved practice result exists for this lesson." }, { status: 404 });
    }
    if (!item) return NextResponse.json({ error: "This word is not part of the lesson." }, { status: 404 });

    const state = progress.lessonState as SavedState;
    const clearedIds = Array.isArray(state.practiceClearedWordIds)
      ? state.practiceClearedWordIds.filter((id): id is string => typeof id === "string")
      : [];
    const alreadyDone = clearedIds.includes(wordId);
    const practiceMiss = Array.isArray(state.practiceRetryMisses) && state.practiceRetryMisses.includes(wordId);
    const clozeIds = new Set(item.word.clozes.map(({ id }) => id));
    const clozeMisses = Array.isArray(state.clozeAnswers)
      ? state.clozeAnswers.filter((answer) => {
          if (!answer || typeof answer !== "object" || Array.isArray(answer)) return false;
          const itemAnswer = answer as { id?: unknown; isCorrect?: unknown; correctAnswer?: unknown };
          return typeof itemAnswer.id === "string"
            && clozeIds.has(itemAnswer.id)
            && itemAnswer.isCorrect === false
            && typeof itemAnswer.correctAnswer === "string"
            && itemAnswer.correctAnswer.length > 0;
        }).length
      : 0;
    const isFlagged = practiceMiss || clozeMisses >= 2;

    if (done && !isFlagged && !alreadyDone) {
      return NextResponse.json({ error: "This word is not marked as needing practice." }, { status: 409 });
    }

    const nextClearedIds = done
      ? [...new Set([...clearedIds, wordId])]
      : clearedIds.filter((id) => id !== wordId);
    const nextState = { ...state, practiceClearedWordIds: nextClearedIds };
    if (JSON.stringify(nextState).length > 100_000) {
      return NextResponse.json({ error: "Practice status could not be saved." }, { status: 413 });
    }

    await prisma.userLessonProgress.update({
      where: { userId_lessonId: { userId: auth.user.id, lessonId } },
      data: { lessonState: nextState as Prisma.InputJsonValue },
    });

    return NextResponse.json({ wordId, practiceCompleted: done });
  } catch (error) {
    console.error("PATCH student word practice status error:", error);
    return NextResponse.json({ error: "Could not update practice status." }, { status: 500 });
  }
}
