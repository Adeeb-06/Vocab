import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleLesson } from "@/lib/student/lesson-access";

type RouteContext = {
  params: Promise<{ lessonId: string }>;
};

function normalizeAnswer(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export async function POST(
  request: NextRequest,
  { params }: RouteContext
) {
  const auth = await requireApiRole(request, "user");

  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { lessonId } = await params;

    if (!/^[a-f\d]{24}$/i.test(lessonId)) {
      return NextResponse.json(
        { error: "Invalid lesson ID." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);

    const clozeId = body?.clozeId;
    const answer = body?.answer;

    if (
      typeof clozeId !== "string" ||
      !/^[a-f\d]{24}$/i.test(clozeId) ||
      typeof answer !== "string" ||
      !answer.trim() ||
      answer.length > 500
    ) {
      return NextResponse.json(
        { error: "A valid cloze ID and answer are required." },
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

    // Fetch the answer only on the server.
    const cloze = await prisma.wordCloze.findUnique({
      where: { id: clozeId },
      select: {
        id: true,
        wordId: true,
        answerText: true,
        acceptedAnswers: true,
        explanation: true,
        isVerified: true,
      },
    });

    if (!cloze || !cloze.isVerified) {
      return NextResponse.json(
        { error: "Cloze question not found." },
        { status: 404 }
      );
    }

    // Ensure this cloze belongs to a word in the requested lesson.
    const lessonItem = await prisma.wordListItem.findFirst({
      where: {
        lessonId,
        wordId: cloze.wordId,
      },
      select: { id: true },
    });

    if (!lessonItem) {
      return NextResponse.json(
        { error: "This question does not belong to this lesson." },
        { status: 403 }
      );
    }

    const submittedAnswer = normalizeAnswer(answer);

    const validAnswers = [
      cloze.answerText,
      ...cloze.acceptedAnswers,
    ].map(normalizeAnswer);

    const isCorrect = validAnswers.includes(submittedAnswer);

    return NextResponse.json({
      isCorrect,
      correctAnswer: cloze.answerText,
      explanation: cloze.explanation,
      levelUpdated: false,
      updateReason: "PAIR_REVIEW_PENDING",
    });
  } catch (error) {
    console.error("POST student cloze error:", error);

    return NextResponse.json(
      { error: "Failed to submit cloze answer." },
      { status: 500 }
    );
  }
}
