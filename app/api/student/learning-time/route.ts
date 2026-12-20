import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getDhakaDateKey } from "@/lib/student/dhaka-date";

export async function POST(request: NextRequest) {
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const durationSeconds = body?.durationSeconds;
  if (!Number.isInteger(durationSeconds) || durationSeconds < 10 || durationSeconds > 60) {
    return NextResponse.json({ error: "Learning time must be between 10 and 60 seconds." }, { status: 400 });
  }

  try {
    const dateKey = getDhakaDateKey(new Date());
    const activity = await prisma.userDailyLearningActivity.upsert({
      where: { userId_dateKey: { userId: auth.user.id, dateKey } },
      create: { userId: auth.user.id, dateKey, learningSeconds: durationSeconds },
      update: { learningSeconds: { increment: durationSeconds } },
      select: { learningSeconds: true },
    });
    const todayLearningMinutes = activity.learningSeconds / 60;

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { todayLearningDate: dateKey, todayLearningMinutes },
    });

    return NextResponse.json({ dateKey, todayLearningMinutes });
  } catch (error) {
    console.error("Failed to record student learning time:", error);
    return NextResponse.json({ error: "Could not save today’s learning time." }, { status: 500 });
  }
}
