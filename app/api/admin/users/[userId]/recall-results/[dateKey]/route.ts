import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDhakaCalendarDays } from "@/lib/student/dhaka-date";

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string; dateKey: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;
  const { userId, dateKey } = await params;
  if (!/^[a-f\d]{24}$/i.test(userId)) return NextResponse.json({ message: "Invalid student ID." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !Number.isFinite(Date.parse(`${dateKey}T12:00:00.000Z`))) return NextResponse.json({ message: "Invalid review date." }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({ where: { id: userId, role: "user" }, select: { id: true, name: true } });
    if (!user) return NextResponse.json({ message: "Student not found." }, { status: 404 });
    const start = addDhakaCalendarDays(new Date(`${dateKey}T12:00:00.000Z`), 0);
    const end = addDhakaCalendarDays(new Date(`${dateKey}T12:00:00.000Z`), 1);
    const attempts = await prisma.userAnswerAttempt.findMany({
      where: { userId, questionType: "ACTIVE_RECALL_CLOZE", answeredAt: { gte: start, lt: end } },
      orderBy: { answeredAt: "asc" },
      select: { id: true, answerText: true, isCorrect: true, answeredAt: true, word: { select: { word: true } }, cloze: { select: { prompt: true, answerText: true, explanation: true } } },
    });
    const correctCount = attempts.filter((item) => item.isCorrect).length;
    return NextResponse.json({ student: user, dateKey, questionCount: attempts.length, correctCount, accuracy: attempts.length ? Math.round(correctCount / attempts.length * 100) : 0, answers: attempts.map((item) => ({ id: item.id, word: item.word.word, prompt: item.cloze?.prompt ?? "Review question", answer: item.answerText, correctAnswer: item.cloze?.answerText ?? "—", explanation: item.cloze?.explanation ?? null, isCorrect: item.isCorrect, answeredAt: item.answeredAt.toISOString() })) });
  } catch (error) {
    console.error("GET ADMIN STUDENT RECALL DAY ERROR:", error);
    return NextResponse.json({ message: "Could not load this active recall result." }, { status: 500 });
  }
}
