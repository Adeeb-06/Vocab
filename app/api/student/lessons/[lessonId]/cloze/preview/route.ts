import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleLesson } from "@/lib/student/lesson-access";

type RouteContext = { params: Promise<{ lessonId: string }> };

function normalizeAnswer(value: string) {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Grades a practice-only cloze retake. This route intentionally performs no writes. */
export async function POST(request: NextRequest, { params }: RouteContext) {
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
    const answers = body?.answers;
    if (
      !Array.isArray(answers) || answers.length === 0 || answers.length > 100 ||
      answers.some((item) => !item || typeof item.clozeId !== "string" || !/^[a-f\d]{24}$/i.test(item.clozeId) || typeof item.answer !== "string" || !item.answer.trim() || item.answer.length > 500) ||
      new Set(answers.map((item) => item.clozeId)).size !== answers.length
    ) {
      return NextResponse.json({ error: "Submit the completed cloze answers." }, { status: 400 });
    }

    const lessonItems = await prisma.wordListItem.findMany({
      where: { lessonId },
      select: { word: { select: { clozes: { where: { isVerified: true }, orderBy: [{ difficultyLevel: "asc" }, { id: "asc" }], take: 2, select: { id: true } } } } },
    });
    const expectedIds = lessonItems.flatMap(({ word }) => word.clozes.map(({ id }) => id));
    const submittedIds = answers.map((item) => item.clozeId);
    if (submittedIds.length !== expectedIds.length || expectedIds.some((id) => !submittedIds.includes(id))) {
      return NextResponse.json({ error: "Submit every cloze question in this lesson exactly once." }, { status: 400 });
    }

    const clozes = await prisma.wordCloze.findMany({
      where: { id: { in: expectedIds }, isVerified: true },
      select: { id: true, wordId: true, prompt: true, answerText: true, acceptedAnswers: true, explanation: true },
    });
    if (clozes.length !== expectedIds.length) {
      return NextResponse.json({ error: "Cloze questions could not be loaded." }, { status: 404 });
    }

    const clozeById = new Map(clozes.map((cloze) => [cloze.id, cloze]));
    const checkedAnswers = answers.map((item) => {
      const cloze = clozeById.get(item.clozeId)!;
      const accepted = [cloze.answerText, ...cloze.acceptedAnswers].map(normalizeAnswer);
      return {
        clozeId: cloze.id,
        wordId: cloze.wordId,
        prompt: cloze.prompt,
        answer: item.answer.trim(),
        correctAnswer: cloze.answerText,
        explanation: cloze.explanation,
        isCorrect: accepted.includes(normalizeAnswer(item.answer)),
      };
    });

    return NextResponse.json({
      answers: checkedAnswers,
      correctCount: checkedAnswers.filter(({ isCorrect }) => isCorrect).length,
      totalCount: checkedAnswers.length,
    });
  } catch (error) {
    console.error("POST student cloze preview error:", error);
    return NextResponse.json({ error: "Failed to grade the cloze retake." }, { status: 500 });
  }
}
