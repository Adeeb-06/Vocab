import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const MAX_QUESTIONS = 3000;
type QuestionInput = { wordId: string; type: "SYNONYM" | "CLOZE"; clozeId: string | null };
type ExamStatus = "DRAFT" | "READY";

function parsePayload(value: unknown): { title: string; status: ExamStatus; questions: QuestionInput[] } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const status = body.status;
  const rows = body.questions;
  if (!title || title.length > 120 || (status !== "DRAFT" && status !== "READY") || !Array.isArray(rows) || rows.length > MAX_QUESTIONS || (status === "READY" && rows.length === 0)) return null;
  const questions: QuestionInput[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const item = row as Record<string, unknown>;
    if (typeof item.wordId !== "string" || !OBJECT_ID.test(item.wordId)) return null;
    const type = item.type;
    const clozeId = item.clozeId === null || item.clozeId === undefined ? null : item.clozeId;
    if ((type !== "SYNONYM" && type !== "CLOZE") || (type === "SYNONYM" && clozeId !== null)
      || (type === "CLOZE" && (typeof clozeId !== "string" || !OBJECT_ID.test(clozeId as string)))) return null;
    const question: QuestionInput = { wordId: item.wordId, type, clozeId: clozeId as string | null };
    const key = `${question.wordId}:${question.type}:${question.clozeId ?? ""}`;
    if (seen.has(key)) return null;
    seen.add(key);
    questions.push(question);
  }
  return { title, status, questions };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ programId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;
  const { programId } = await params;
  if (!OBJECT_ID.test(programId)) return NextResponse.json({ message: "Invalid program ID." }, { status: 400 });
  try {
    const program = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true, title: true,
        megaExam: { select: { id: true, title: true, status: true, questions: { orderBy: { order: "asc" }, select: { wordId: true, clozeId: true, type: true, order: true } } } },
        lessons: {
          orderBy: { order: "asc" },
          select: {
            lesson: {
              select: {
                items: {
                  select: {
                    order: true,
                    lessonOrder: true,
                    word: {
                      select: {
                        id: true,
                        word: true,
                        senses: { select: { synonyms: true } },
                        clozes: {
                          where: { isVerified: true },
                          orderBy: { createdAt: "asc" },
                          select: { id: true, prompt: true, pattern: true },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!program) return NextResponse.json({ message: "Program not found." }, { status: 404 });
    const uniqueWords = new Map<string, { id: string; word: string; hasSynonyms: boolean; clozes: Array<{ id: string; prompt: string; pattern: string }> }>();
    for (const membership of program.lessons) {
      const items = [...membership.lesson.items].sort((a, b) => (a.lessonOrder ?? a.order) - (b.lessonOrder ?? b.order));
      for (const item of items) {
        if (uniqueWords.has(item.word.id)) continue;
        uniqueWords.set(item.word.id, {
          id: item.word.id,
          word: item.word.word,
          hasSynonyms: item.word.senses.some((sense) => sense.synonyms.some((synonym) => synonym.trim().length > 0)),
          clozes: item.word.clozes.map((cloze) => ({ id: cloze.id, prompt: cloze.prompt, pattern: cloze.pattern })),
        });
      }
    }
    return NextResponse.json({
      program: { id: program.id, title: program.title },
      words: [...uniqueWords.values()],
      exam: program.megaExam ? {
        id: program.megaExam.id,
        title: program.megaExam.title,
        status: program.megaExam.status === "DRAFT" ? "DRAFT" : "READY",
        questions: program.megaExam.questions.map(({ wordId, clozeId, type }) => ({ wordId, clozeId, type })),
      } : null,
    });
  } catch (error) {
    console.error("GET ADMIN PROGRAM MEGA EXAM ERROR:", error);
    return NextResponse.json({ message: "Could not load the program exam setup." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ programId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;
  const { programId } = await params;
  if (!OBJECT_ID.test(programId)) return NextResponse.json({ message: "Invalid program ID." }, { status: 400 });
  const payload = parsePayload(await request.json().catch(() => null));
  if (!payload) return NextResponse.json({ message: "Add an exam title and choose a valid save option." }, { status: 400 });

  try {
    const program = await prisma.program.findUnique({
      where: { id: programId },
      select: {
        id: true,
        lessons: {
          select: {
            lesson: {
              select: {
                items: {
                  select: {
                    wordId: true,
                    word: {
                      select: {
                        id: true,
                        senses: { select: { synonyms: true } },
                        clozes: { where: { isVerified: true }, select: { id: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!program) return NextResponse.json({ message: "Program not found." }, { status: 404 });
    const words = new Map<string, { hasSynonyms: boolean; clozeIds: Set<string> }>();
    for (const membership of program.lessons) for (const item of membership.lesson.items) {
      words.set(item.word.id, { hasSynonyms: item.word.senses.some((sense) => sense.synonyms.some((text) => text.trim())), clozeIds: new Set(item.word.clozes.map((cloze) => cloze.id)) });
    }
    const invalidSelection = payload.questions.some((question) => {
      const word = words.get(question.wordId);
      if (!word) return true;
      return question.type === "SYNONYM" ? !word.hasSynonyms : !question.clozeId || !word.clozeIds.has(question.clozeId);
    });
    if (invalidSelection) return NextResponse.json({ message: "Some selected questions are no longer available for this program. Reload and try again." }, { status: 409 });
    const coveredWordIds = new Set(payload.questions.map((question) => question.wordId));
    const uncoveredCount = [...words.keys()].filter((wordId) => !coveredWordIds.has(wordId)).length;
    if (payload.status === "READY" && uncoveredCount > 0) return NextResponse.json({ message: `Choose at least one question for every program word before marking the exam ready. ${uncoveredCount} word${uncoveredCount === 1 ? " is" : "s are"} still uncovered.` }, { status: 400 });

    const saved = await prisma.$transaction(async (tx) => {
      const exam = await tx.programMegaExam.upsert({
        where: { programId },
        create: { programId, title: payload.title, status: payload.status },
        update: { title: payload.title, status: payload.status },
        select: { id: true, title: true, status: true },
      });
      await tx.programMegaExamQuestion.deleteMany({ where: { examId: exam.id } });
      if (payload.questions.length > 0) {
        await tx.programMegaExamQuestion.createMany({
          data: payload.questions.map((question, order) => ({ ...question, examId: exam.id, order: order + 1 })),
        });
      }
      return exam;
    });
    return NextResponse.json({ message: payload.status === "DRAFT" ? "Mega exam draft saved." : "Program mega exam marked ready.", exam: { ...saved, questionCount: payload.questions.length } });
  } catch (error) {
    console.error("SAVE ADMIN PROGRAM MEGA EXAM ERROR:", error);
    return NextResponse.json({ message: "Could not save the program exam setup." }, { status: 500 });
  }
}
