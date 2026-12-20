import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDhakaCalendarDays, getDhakaDateKey } from "@/lib/student/dhaka-date";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  try {
    const now = new Date();
    const today = getDhakaDateKey(now);
    const activityStart = getDhakaDateKey(addDhakaCalendarDays(now, -29));
    const [activities, recallQuestionCount, correctRecallCount, completedLessonCount] = await Promise.all([
      prisma.userDailyLearningActivity.findMany({
        where: { userId: auth.user.id, dateKey: { gte: activityStart, lte: today } },
        orderBy: { dateKey: "asc" },
        select: { dateKey: true, learningSeconds: true },
      }),
      prisma.userAnswerAttempt.count({ where: { userId: auth.user.id, questionType: "ACTIVE_RECALL_CLOZE" } }),
      prisma.userAnswerAttempt.count({ where: { userId: auth.user.id, questionType: "ACTIVE_RECALL_CLOZE", isCorrect: true } }),
      prisma.userLessonProgress.count({ where: { userId: auth.user.id, status: "COMPLETED" } }),
    ]);

    const todayActivity = activities.find((activity) => activity.dateKey === today);
    const activeDates = new Set(activities.filter((activity) => activity.learningSeconds > 0).map((activity) => activity.dateKey));
    let streak = 0;
    let cursor = activeDates.has(today) ? today : getDhakaDateKey(addDhakaCalendarDays(new Date(`${today}T06:00:00.000Z`), -1));
    while (activeDates.has(cursor)) {
      streak += 1;
      cursor = getDhakaDateKey(addDhakaCalendarDays(new Date(`${cursor}T06:00:00.000Z`), -1));
    }

    const weekDates = Array.from({ length: 7 }, (_, index) => getDhakaDateKey(addDhakaCalendarDays(now, index - 6)));
    const activityByDate = new Map(activities.map((activity) => [activity.dateKey, activity.learningSeconds]));
    const weeklyActivity = weekDates.map((dateKey) => ({
      dateKey,
      learningSeconds: activityByDate.get(dateKey) ?? 0,
    }));

    return NextResponse.json({
      firstName: auth.user.name.trim().split(/\s+/)[0] || "there",
      today,
      todayLearningMinutes: todayActivity
        ? todayActivity.learningSeconds / 60
        : auth.user.todayLearningDate === today ? auth.user.todayLearningMinutes : 0,
      weeklyActivity,
      daysActive: activeDates.size,
      currentStreak: streak,
      completedLessonCount,
      recallAccuracy: recallQuestionCount ? Math.round((correctRecallCount / recallQuestionCount) * 100) : null,
      recallQuestionCount,
    });
  } catch (error) {
    console.error("Failed to load student dashboard stats:", error);
    return NextResponse.json({ error: "Could not load your dashboard." }, { status: 500 });
  }
}
