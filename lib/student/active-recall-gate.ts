import { prisma } from "@/lib/prisma";
import { addDhakaCalendarDays, getDhakaDateKey } from "@/lib/student/dhaka-date";

/** Counts due review days that can currently be completed in active recall. */
export async function getActiveRecallBacklogDays(userId: string, now = new Date()) {
  const dueRecords = await prisma.userWordProgress.findMany({
    where: {
      userId,
      box: { lt: 6 },
      nextReviewAt: { lt: addDhakaCalendarDays(now, 1) },
    },
    select: {
      box: true,
      nextReviewAt: true,
      word: {
        select: {
          clozes: {
            where: { isVerified: true },
            orderBy: [{ difficultyLevel: "asc" }, { id: "asc" }],
            select: { id: true },
          },
        },
      },
    },
  });

  const reviewDays = new Set<string>();
  for (const record of dueRecords) {
    const offset = record.box <= 2 ? record.box * 2 : 0;
    if (record.word.clozes.slice(offset, offset + 2).length === 2) {
      reviewDays.add(getDhakaDateKey(record.nextReviewAt));
    }
  }
  return reviewDays.size;
}

export function requiresActiveRecallBeforeLesson(
  backlogDays: number,
  lessonStatus: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED",
) {
  return backlogDays >= 2 && lessonStatus !== "COMPLETED";
}
