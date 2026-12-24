import { prisma } from "@/lib/prisma";
import { getActiveRecallBacklogDays, requiresActiveRecallBeforeLesson } from "@/lib/student/active-recall-gate";

export async function getAccessibleLesson(
  userId: string,
  lessonId: string
) {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      wordListId: true,
      lessonNumber: true,
      title: true,
      description: true,
      status: true,
      programMembership: { select: { programId: true, order: true } },
    },
  });

  if (!lesson || lesson.status !== "PUBLISHED") {
    return {
      ok: false as const,
      status: 404,
      error: "Lesson is not available.",
    };
  }

  const currentProgress = await prisma.userLessonProgress.findUnique({
    where: { userId_lessonId: { userId, lessonId } },
    select: { status: true },
  });
  if (currentProgress?.status === "COMPLETED") {
    return { ok: true as const, lesson };
  }

  let previousLesson: { id: string } | null;
  if (lesson.programMembership) {
    const membership = await prisma.programLesson.findFirst({
        where: {
          programId: lesson.programMembership.programId,
          order: { lt: lesson.programMembership.order },
          lesson: {
            is: {
              status: "PUBLISHED",
            },
          },
        },
        orderBy: { order: "desc" },
        select: { lessonId: true },
      });
    previousLesson = membership ? { id: membership.lessonId } : null;
  } else {
    previousLesson = await prisma.lesson.findFirst({
        where: {
          wordListId: lesson.wordListId,
          lessonNumber: { lt: lesson.lessonNumber },
          status: "PUBLISHED",
        },
        orderBy: { lessonNumber: "desc" },
        select: { id: true },
      });
  }

  if (previousLesson) {
    const previousProgress =
      await prisma.userLessonProgress.findUnique({
        where: {
          userId_lessonId: {
            userId,
            lessonId: previousLesson.id,
          },
        },
        select: { status: true },
      });

    if (previousProgress?.status !== "COMPLETED") {
      return {
        ok: false as const,
        status: 403,
        error: "Complete the previous lesson to unlock this lesson.",
      };
    }
  }

  const lessonStatus = currentProgress?.status ?? "NOT_STARTED";
  if (lessonStatus === "NOT_STARTED" && requiresActiveRecallBeforeLesson(
    await getActiveRecallBacklogDays(userId),
    lessonStatus,
  )) {
    return {
      ok: false as const,
      status: 403,
      error: "Complete an active recall session before starting your next lesson.",
    };
  }

  return {
    ok: true as const,
    lesson,
  };
}
