import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 20;
type SavedAnswer = { id?: unknown; wordId?: unknown; isCorrect?: unknown };
function answers(value: unknown): SavedAnswer[] {
  return Array.isArray(value) ? value.filter((item): item is SavedAnswer => Boolean(item) && typeof item === "object") : [];
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  if (!/^[a-f\d]{24}$/i.test(userId)) return NextResponse.json({ message: "Invalid student ID." }, { status: 400 });
  const requestedPage = Number(request.nextUrl.searchParams.get("page") ?? 1);
  if (!Number.isInteger(requestedPage) || requestedPage < 1) return NextResponse.json({ message: "Invalid page." }, { status: 400 });

  try {
    const user = await prisma.user.findUnique({ where: { id: userId, role: "user" }, select: { id: true, name: true } });
    if (!user) return NextResponse.json({ message: "Student not found." }, { status: 404 });
    const where = { userId, status: "COMPLETED" as const };
    const [total, rows] = await Promise.all([
      prisma.userLessonProgress.count({ where }),
      prisma.userLessonProgress.findMany({
        where, orderBy: [{ completedAt: "desc" }, { updatedAt: "desc" }],
        skip: (requestedPage - 1) * PAGE_SIZE, take: PAGE_SIZE,
        select: {
          id: true, score: true, completedAt: true, lessonState: true,
          lesson: { select: {
            title: true, lessonNumber: true,
            programMembership: { select: { program: { select: { title: true } } } },
            wordList: { select: { title: true } },
            items: { select: { wordId: true, word: { select: { word: true, clozes: { select: { id: true } } } } }, orderBy: { lessonOrder: "asc" } },
          } },
        },
      }),
    ]);
    const results = rows.map((row) => {
      const state = row.lessonState && typeof row.lessonState === "object" && !Array.isArray(row.lessonState) ? row.lessonState as Record<string, unknown> : {};
      const synonymAnswers = answers(state.synonymAnswers);
      const clozeAnswers = answers(state.clozeAnswers);
      const retryIds = Array.isArray(state.practiceRetryMisses) ? state.practiceRetryMisses.filter((id): id is string => typeof id === "string") : [];
      const retrySet = new Set(retryIds);
      const reviewWords = [...new Set(row.lesson.items.filter((item) => retrySet.has(item.wordId)).map((item) => item.word.word))];
      const clozeWordById = new Map(row.lesson.items.flatMap((item) => item.word.clozes.map((cloze) => [cloze.id, item.word.word] as const)));
      const missCount = new Map<string, number>();
      for (const answer of clozeAnswers) if (answer.isCorrect === false) {
        const answerKey = typeof answer.id === "string" ? answer.id : typeof answer.wordId === "string" ? answer.wordId : null;
        const word = answerKey ? clozeWordById.get(answerKey) ?? row.lesson.items.find((item) => item.wordId === answerKey)?.word.word : null;
        if (word) missCount.set(word, (missCount.get(word) ?? 0) + 1);
      }
      const practiceTotal = row.lesson.items.length;
      const practiceCorrect = typeof state.practiceCorrect === "number" && Number.isFinite(state.practiceCorrect) ? state.practiceCorrect : null;
      return {
        id: row.id, title: row.lesson.title, lessonNumber: row.lesson.lessonNumber,
        collectionTitle: row.lesson.programMembership?.program.title ?? row.lesson.wordList.title,
        completedAt: row.completedAt?.toISOString() ?? null, score: row.score,
        practice: practiceCorrect === null ? null : { correct: practiceCorrect, total: practiceTotal },
        connections: synonymAnswers.length ? { correct: synonymAnswers.filter((answer) => answer.isCorrect === true).length, total: synonymAnswers.length } : null,
        cloze: clozeAnswers.length ? { correct: clozeAnswers.filter((answer) => answer.isCorrect === true).length, total: clozeAnswers.length } : null,
        reviewWords,
        extraCareWords: [...missCount.entries()].filter(([, count]) => count >= 2).map(([word]) => word),
      };
    });
    return NextResponse.json({ student: user, results, pagination: { page: requestedPage, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) } });
  } catch (error) {
    console.error("GET ADMIN STUDENT LESSON RESULTS ERROR:", error);
    return NextResponse.json({ message: "Could not load lesson results." }, { status: 500 });
  }
}
