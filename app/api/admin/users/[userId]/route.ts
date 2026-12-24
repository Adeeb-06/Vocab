import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDhakaCalendarDays, getDhakaDateKey } from "@/lib/student/dhaka-date";

const LESSON_STAGES = ["Learning", "Practice", "Synonyms & antonyms", "Cloze", "Results"];
const RECALL_STAGES = ["Word cards", "Cloze review", "Complete"];

function readStage(value: unknown, labels: string[]) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const stage = (value as Record<string, unknown>).stage;
  if (typeof stage !== "number" || !Number.isInteger(stage)) return null;
  return { index: stage, label: labels[Math.min(Math.max(stage, 0), labels.length - 1)] };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> },
) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  const { userId } = await params;
  if (!/^[a-f\d]{24}$/i.test(userId)) {
    return NextResponse.json({ message: "Invalid student ID." }, { status: 400 });
  }

  try {
    const now = new Date();
    const today = getDhakaDateKey(now);
    const firstDay = getDhakaDateKey(addDhakaCalendarDays(now, -13));
    const tomorrow = addDhakaCalendarDays(now, 1);

    const [
      user,
      lifetimeActivity,
      recentActivity,
      trackedWords,
      learnedWords,
      recallingWords,
      masteryWords,
      wordsWithLapses,
      dueWords,
      recallAttempts,
      correctRecallAttempts,
      completedLessonCount,
      inProgressLessons,
      recallSession,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId, role: "user" },
        select: { id: true, name: true, email: true, image: true, createdAt: true },
      }),
      prisma.userDailyLearningActivity.aggregate({
        where: { userId },
        _sum: { learningSeconds: true },
      }),
      prisma.userDailyLearningActivity.findMany({
        where: { userId, dateKey: { gte: firstDay, lte: today } },
        orderBy: { dateKey: "asc" },
        select: { dateKey: true, learningSeconds: true },
      }),
      prisma.userWordProgress.count({ where: { userId } }),
      prisma.userWordProgress.count({ where: { userId, box: { gte: 1 } } }),
      prisma.userWordProgress.count({ where: { userId, box: { gte: 2, lt: 5 } } }),
      prisma.userWordProgress.count({ where: { userId, box: { gte: 5 } } }),
      prisma.userWordProgress.count({ where: { userId, lapses: { gt: 0 } } }),
      prisma.userWordProgress.count({ where: { userId, box: { lt: 6 }, nextReviewAt: { lt: tomorrow } } }),
      prisma.userAnswerAttempt.count({ where: { userId, questionType: "ACTIVE_RECALL_CLOZE" } }),
      prisma.userAnswerAttempt.count({ where: { userId, questionType: "ACTIVE_RECALL_CLOZE", isCorrect: true } }),
      prisma.userLessonProgress.count({ where: { userId, status: "COMPLETED" } }),
      prisma.userLessonProgress.findMany({
        where: { userId, status: "IN_PROGRESS" },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: {
          id: true,
          score: true,
          lessonState: true,
          startedAt: true,
          updatedAt: true,
          lesson: {
            select: {
              id: true,
              title: true,
              lessonNumber: true,
              programMembership: { select: { program: { select: { title: true } } } },
              wordList: { select: { title: true } },
            },
          },
        },
      }),
      prisma.userActiveRecallSession.findUnique({
        where: { userId },
        select: { status: true, dateKey: true, sessionState: true, startedAt: true, completedAt: true, updatedAt: true },
      }),
    ]);

    if (!user) return NextResponse.json({ message: "Student not found." }, { status: 404 });

    const activityByDate = new Map(recentActivity.map((item) => [item.dateKey, item.learningSeconds]));
    const studyDays = Array.from({ length: 14 }, (_, index) => {
      const dateKey = getDhakaDateKey(addDhakaCalendarDays(now, index - 13));
      return { dateKey, learningSeconds: activityByDate.get(dateKey) ?? 0 };
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        createdAt: user.createdAt.toISOString(),
      },
      study: {
        lifetimeSeconds: lifetimeActivity._sum.learningSeconds ?? 0,
        todaySeconds: recentActivity.find((item) => item.dateKey === today)?.learningSeconds ?? 0,
        last14Days: studyDays,
      },
      vocabulary: {
        tracked: trackedWords,
        learned: learnedWords,
        recalling: recallingWords,
        mastery: masteryWords,
        withPastLapses: wordsWithLapses,
        dueForRecall: dueWords,
      },
      recall: {
        attempts: recallAttempts,
        correct: correctRecallAttempts,
        accuracy: recallAttempts ? Math.round((correctRecallAttempts / recallAttempts) * 100) : null,
        session: recallSession ? {
          status: recallSession.status,
          dateKey: recallSession.dateKey,
          stage: readStage(recallSession.sessionState, RECALL_STAGES),
          startedAt: recallSession.startedAt?.toISOString() ?? null,
          completedAt: recallSession.completedAt?.toISOString() ?? null,
          updatedAt: recallSession.updatedAt.toISOString(),
        } : null,
      },
      lessons: {
        completed: completedLessonCount,
        inProgress: inProgressLessons.map((item) => ({
          id: item.lesson.id,
          title: item.lesson.title,
          lessonNumber: item.lesson.lessonNumber,
          collectionTitle: item.lesson.programMembership?.program.title ?? item.lesson.wordList.title,
          score: item.score,
          stage: readStage(item.lessonState, LESSON_STAGES),
          startedAt: item.startedAt?.toISOString() ?? null,
          updatedAt: item.updatedAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("GET ADMIN STUDENT PROFILE ERROR:", error);
    return NextResponse.json({ message: "Could not load student profile." }, { status: 500 });
  }
}
