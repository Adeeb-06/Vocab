import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleLesson } from "@/lib/student/lesson-access";
import { Prisma } from "@prisma/client";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const auth = await requireApiRole(request, "user");

  if (!auth.ok) return auth.response;

  try {
    const { lessonId } = await params;

    if (!/^[a-f\d]{24}$/i.test(lessonId)) {
      return NextResponse.json(
        { error: "Invalid lesson ID." },
        { status: 400 }
      );
    }

    const access = await getAccessibleLesson(auth.user.id, lessonId);

    if (!access.ok) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status }
      );
    }

    const debug = await prisma.wordListItem.findMany({
  where: {
    wordListId: access.lesson.wordListId,
  },
  select: {
    id: true,
    wordId: true,
    wordListId: true,
    lessonId: true,
    lessonOrder: true,
    word: {
      select: {
        word: true,
      },
    },
  },
});

console.log("LESSON ITEMS DEBUG:", debug);

    const existing = await prisma.userLessonProgress.findUnique({
      where: {
        userId_lessonId: {
          userId: auth.user.id,
          lessonId,
        },
      },
    });

    if (existing?.status === "COMPLETED") {
      return NextResponse.json({
        message: "Lesson already completed.",
        progress: existing,
      });
    }

    const progress = await prisma.userLessonProgress.upsert({
      where: {
        userId_lessonId: {
          userId: auth.user.id,
          lessonId,
        },
      },
      create: {
        userId: auth.user.id,
        lessonId,
        status: "IN_PROGRESS",
        startedAt: new Date(),
      },
      update: {
        status: "IN_PROGRESS",
        startedAt: existing?.startedAt ?? new Date(),
      },
    });

    return NextResponse.json({
      message: "Lesson started.",
      progress,
    });
  } catch (error) {
    console.error("START LESSON ERROR:", error);

    return NextResponse.json(
      { error: "Failed to start lesson." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const auth = await requireApiRole(request, "user");

  if (!auth.ok) return auth.response;

  try {
    const { lessonId } = await params;
    if (!/^[a-f\d]{24}$/i.test(lessonId)) {
      return NextResponse.json({ error: "Invalid lesson ID." }, { status: 400 });
    }

    const access = await getAccessibleLesson(auth.user.id, lessonId);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const body = await request.json().catch(() => null);
    const state = body?.lessonState;
    const validState =
      state &&
      typeof state === "object" &&
      !Array.isArray(state) &&
      Number.isInteger(state.stage) && state.stage >= 0 && state.stage <= 4 &&
      Number.isInteger(state.batchIndex) && state.batchIndex >= 0 &&
      Number.isInteger(state.learningIndex) && state.learningIndex >= 0 &&
      Number.isInteger(state.practiceIndex) && state.practiceIndex >= 0 &&
      Number.isInteger(state.practiceCorrect) && state.practiceCorrect >= 0 &&
      Number.isInteger(state.synonymIndex) && state.synonymIndex >= 0 &&
      Number.isInteger(state.clozeIndex) && state.clozeIndex >= 0 &&
      Number.isInteger(state.clozeWordListUses) && state.clozeWordListUses >= 0 && state.clozeWordListUses <= 5 &&
      Array.isArray(state.practiceRetryIds) &&
      Array.isArray(state.practiceFirstPassMisses) &&
      Array.isArray(state.practiceRetryMisses) &&
      (!("practiceClearedWordIds" in state) || Array.isArray(state.practiceClearedWordIds)) &&
      Array.isArray(state.synonymAnswers) &&
      Array.isArray(state.clozeAnswers) &&
      typeof state.practiceAnswer === "string" &&
      (state.practiceFeedback === null || typeof state.practiceFeedback === "boolean") &&
      typeof state.synonymAnswer === "string" &&
      (state.synonymFeedback === null || typeof state.synonymFeedback === "boolean") &&
      state.stageFlowVersion === 2 &&
      typeof state.clozeAnswer === "string" &&
      (state.clozeResult === null || typeof state.clozeResult === "object");

    if (!validState || JSON.stringify(state).length > 100_000) {
      return NextResponse.json({ error: "Invalid lesson progress data." }, { status: 400 });
    }

    const persistedState = {
      ...state,
      practiceClearedWordIds: Array.isArray(state.practiceClearedWordIds) ? state.practiceClearedWordIds : [],
    };

    const existing = await prisma.userLessonProgress.findUnique({
      where: { userId_lessonId: { userId: auth.user.id, lessonId } },
      select: { status: true, startedAt: true },
    });

    if (existing?.status === "COMPLETED") {
      return NextResponse.json({ error: "This lesson is already completed." }, { status: 409 });
    }

    const progress = await prisma.userLessonProgress.upsert({
      where: { userId_lessonId: { userId: auth.user.id, lessonId } },
      create: {
        userId: auth.user.id,
        lessonId,
        status: "IN_PROGRESS",
        startedAt: new Date(),
        lessonState: persistedState as Prisma.InputJsonValue,
      },
      update: {
        status: "IN_PROGRESS",
        startedAt: existing?.startedAt ?? new Date(),
        lessonState: persistedState as Prisma.InputJsonValue,
      },
      select: { status: true, lessonState: true, updatedAt: true },
    });

    return NextResponse.json({ progress });
  } catch (error) {
    console.error("SAVE STUDENT LESSON PROGRESS ERROR:", error);
    return NextResponse.json({ error: "Failed to save lesson progress." }, { status: 500 });
  }
}
