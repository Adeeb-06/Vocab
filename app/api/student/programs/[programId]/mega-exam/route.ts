import { NextRequest, NextResponse, connection } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type {
  MegaExamAnswerInput,
  MegaExamAttemptView,
  MegaExamPublicQuestion,
  MegaExamResultAnswer,
  MegaExamSectionResult,
  MegaExamStoredQuestion,
  StudentMegaExamResponse,
} from "@/lib/student/mega-exam";

const OBJECT_ID = /^[a-f\d]{24}$/i;
type SectionNumber = 1 | 2;

function normalized(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function unique(values: string[]) {
  const seen = new Set<string>();
  return values.map((value) => value.trim()).filter((value) => {
    const key = normalized(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  return result >>> 0;
}

function makeOptions(correctAnswer: string, acceptedAnswers: string[], candidates: string[], seed: string) {
  const accepted = new Set([correctAnswer, ...acceptedAnswers].map(normalized));
  const eligible = unique(candidates).filter((candidate) => !accepted.has(normalized(candidate)));
  const answerWordCount = correctAnswer.trim().split(/\s+/).filter(Boolean).length;
  const sameWordCount = eligible.filter((candidate) => candidate.trim().split(/\s+/).filter(Boolean).length === answerWordCount);
  const distractors = sameWordCount
    .sort((left, right) => Math.abs(left.length - correctAnswer.length) - Math.abs(right.length - correctAnswer.length)
      || hash(`${seed}:${normalized(left)}`) - hash(`${seed}:${normalized(right)}`)
      || left.localeCompare(right))
    .slice(0, 3);
  return [correctAnswer, ...distractors]
    .sort((left, right) => hash(`${seed}:option:${normalized(left)}`) - hash(`${seed}:option:${normalized(right)}`) || left.localeCompare(right));
}

function parseSnapshot(value: unknown): MegaExamStoredQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is MegaExamStoredQuestion => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const question = item as Record<string, unknown>;
    return typeof question.id === "string" && typeof question.wordId === "string"
      && typeof question.word === "string" && (question.type === "SYNONYM" || question.type === "CLOZE")
      && typeof question.prompt === "string" && Array.isArray(question.options)
      && question.options.every((option) => typeof option === "string")
      && typeof question.correctAnswer === "string" && Array.isArray(question.acceptedAnswers)
      && question.acceptedAnswers.every((answer) => typeof answer === "string")
      && (question.section === 1 || question.section === 2);
  });
}

function parseDraft(value: unknown): MegaExamAnswerInput[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is MegaExamAnswerInput => Boolean(item) && typeof item === "object"
    && typeof (item as Record<string, unknown>).questionId === "string"
    && typeof (item as Record<string, unknown>).answer === "string");
}

function parseResult(value: unknown): MegaExamSectionResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result = value as Record<string, unknown>;
  return (result.section === 1 || result.section === 2)
    && typeof result.wordCount === "number" && typeof result.questionCount === "number"
    && typeof result.correctCount === "number" && typeof result.accuracy === "number"
    && Array.isArray(result.answers) ? value as MegaExamSectionResult : null;
}

function publicAttempt(attempt: {
  id: string;
  status: "IN_PROGRESS" | "COMPLETED";
  questionSnapshot: unknown;
  sectionOneDraft: unknown;
  sectionOneResult: unknown;
  sectionTwoDraft: unknown;
  sectionTwoResult: unknown;
  startedAt: Date;
  sectionOneCompletedAt: Date | null;
  completedAt: Date | null;
}): MegaExamAttemptView {
  const storedQuestions = parseSnapshot(attempt.questionSnapshot);
  const questions: MegaExamPublicQuestion[] = storedQuestions.map((question) => ({
    id: question.id, wordId: question.wordId, word: question.word, type: question.type,
    prompt: question.prompt, options: question.options, section: question.section,
  }));
  return {
    id: attempt.id,
    status: attempt.status,
    questions,
    sectionOneDraft: parseDraft(attempt.sectionOneDraft),
    sectionOneResult: parseResult(attempt.sectionOneResult),
    sectionTwoDraft: parseDraft(attempt.sectionTwoDraft),
    sectionTwoResult: parseResult(attempt.sectionTwoResult),
    startedAt: attempt.startedAt.toISOString(),
    sectionOneCompletedAt: attempt.sectionOneCompletedAt?.toISOString() ?? null,
    completedAt: attempt.completedAt?.toISOString() ?? null,
  };
}

async function loadReadyExam(programId: string, userId: string) {
  return prisma.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      title: true,
      megaExam: {
        select: {
          id: true,
          title: true,
          status: true,
          questions: {
            orderBy: { order: "asc" },
            select: {
              id: true,
              wordId: true,
              clozeId: true,
              type: true,
              order: true,
              word: { select: { id: true, word: true, senses: { select: { synonyms: true, antonyms: true, collocations: true } } } },
              cloze: { select: { id: true, prompt: true, answerText: true, acceptedAnswers: true, explanation: true, isVerified: true } },
            },
          },
        },
      },
      lessons: {
        where: { lesson: { status: "PUBLISHED" } },
        orderBy: { order: "asc" },
        select: {
          lesson: {
            select: {
              progress: { where: { userId }, select: { status: true } },
              items: {
                orderBy: [{ lessonOrder: "asc" }, { order: "asc" }],
                select: {
                  wordId: true,
                  word: {
                    select: {
                      id: true,
                      word: true,
                      senses: { select: { synonyms: true, antonyms: true, collocations: true } },
                      clozes: { where: { isVerified: true }, select: { answerText: true, acceptedAnswers: true } },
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
}

function orderedUniqueWords(program: NonNullable<Awaited<ReturnType<typeof loadReadyExam>>>) {
  const words = new Map<string, (typeof program.lessons)[number]["lesson"]["items"][number]["word"]>();
  for (const membership of program.lessons) {
    for (const item of membership.lesson.items) if (!words.has(item.wordId)) words.set(item.wordId, item.word);
  }
  return [...words.values()];
}

function createSnapshot(program: NonNullable<Awaited<ReturnType<typeof loadReadyExam>>>, userId: string): MegaExamStoredQuestion[] {
  const exam = program.megaExam;
  if (!exam || exam.status !== "READY") throw new Error("MEGA_EXAM_NOT_READY");
  const words = orderedUniqueWords(program);
  if (words.length < 2) throw new Error("MEGA_EXAM_NEEDS_TWO_WORDS");
  const wordById = new Map(words.map((word) => [word.id, word]));
  const positionByWordId = new Map(words.map((word, index) => [word.id, index]));
  // Distractors must be real vocabulary entries from this program, never invented phrases.
  const allTerms = unique(words.map((word) => word.word));
  const firstSectionWordCount = Math.floor(words.length / 2);
  const questionsBySection: Record<SectionNumber, MegaExamStoredQuestion[]> = { 1: [], 2: [] };

  for (const configured of exam.questions) {
    const word = wordById.get(configured.wordId);
    if (!word) continue;
    const section: SectionNumber = (positionByWordId.get(word.id) ?? 0) < firstSectionWordCount ? 1 : 2;
    let type: "SYNONYM" | "CLOZE";
    let prompt: string;
    let correctAnswer: string;
    let acceptedAnswers: string[];
    let explanation: string | null = null;
    let distractors: string[];

    if (configured.type === "SYNONYM") {
      const synonyms = unique(word.senses.flatMap((sense) => sense.synonyms));
      if (!synonyms.length) throw new Error("MEGA_EXAM_SYNONYM_UNAVAILABLE");
      type = "SYNONYM";
      correctAnswer = synonyms[0];
      acceptedAnswers = synonyms;
      prompt = `Choose a synonym for “${word.word}”.`;
      const excluded = new Set([...synonyms, ...word.senses.flatMap((sense) => sense.antonyms), word.word].map(normalized));
      distractors = allTerms.filter((term) => !excluded.has(normalized(term)));
    } else {
      const cloze = configured.cloze;
      if (!cloze || !cloze.isVerified) throw new Error("MEGA_EXAM_CLOZE_UNAVAILABLE");
      type = "CLOZE";
      correctAnswer = cloze.answerText.trim();
      acceptedAnswers = unique([cloze.answerText, ...cloze.acceptedAnswers]);
      prompt = cloze.prompt.replace(/{{\s*(?:blank|answer|word)\s*}}|\[\s*(?:blank|answer|word)\s*\]|<\s*(?:blank|answer|word)\s*>|_{2,}/gi, "____");
      explanation = cloze.explanation;
      distractors = allTerms;
    }

    const options = makeOptions(correctAnswer, acceptedAnswers, distractors, `${userId}:${exam.id}:${configured.id}`);
    if (options.length < 2) throw new Error("MEGA_EXAM_NOT_ENOUGH_CHOICES");
    questionsBySection[section].push({
      id: configured.id,
      wordId: word.id,
      word: word.word,
      type,
      prompt,
      options,
      section,
      correctAnswer,
      acceptedAnswers,
      explanation,
    });
  }

  if (questionsBySection[1].length === 0 || questionsBySection[2].length === 0) throw new Error("MEGA_EXAM_SECTION_EMPTY");
  for (const section of [1, 2] as const) {
    questionsBySection[section].sort((left, right) => hash(`${userId}:${exam.id}:${section}:${left.id}`) - hash(`${userId}:${exam.id}:${section}:${right.id}`));
  }
  return [...questionsBySection[1], ...questionsBySection[2]];
}

function refreshAttemptOptions(questions: MegaExamStoredQuestion[], wordBank: string[], seed: string) {
  let changed = false;
  const refreshed = questions.map((question) => {
    const candidates = wordBank.filter((word) => normalized(word) !== normalized(question.word));
    const options = makeOptions(question.correctAnswer, question.acceptedAnswers, candidates, `${seed}:${question.id}`);
    if (options.length !== question.options.length || options.some((option, index) => option !== question.options[index])) changed = true;
    return { ...question, options };
  });
  return { questions: refreshed, changed };
}

function keepValidDraft(value: unknown, questions: MegaExamStoredQuestion[]) {
  const optionsByQuestion = new Map(questions.map((question) => [question.id, question.options]));
  return parseDraft(value).filter((answer) => optionsByQuestion.get(answer.questionId)?.some((option) => normalized(option) === normalized(answer.answer)));
}

function sectionMetadata(questions: MegaExamStoredQuestion[]) {
  const one = new Set(questions.filter((question) => question.section === 1).map((question) => question.wordId)).size;
  const two = new Set(questions.filter((question) => question.section === 2).map((question) => question.wordId)).size;
  return { totalWords: one + two, sectionOneWordCount: one, sectionTwoWordCount: two, questionCount: questions.length };
}

function validateAnswerPayload(value: unknown, questions: MegaExamStoredQuestion[], section: SectionNumber, requireAll: boolean) {
  if (!Array.isArray(value) || value.length > questions.length) return null;
  const expected = new Map(questions.filter((question) => question.section === section).map((question) => [question.id, question]));
  const seen = new Set<string>();
  const answers: MegaExamAnswerInput[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    if (typeof record.questionId !== "string" || typeof record.answer !== "string" || record.answer.length > 500) return null;
    const question = expected.get(record.questionId);
    const answer = record.answer.trim();
    if (!question || !answer || seen.has(record.questionId) || !question.options.some((option) => normalized(option) === normalized(answer))) return null;
    seen.add(record.questionId);
    answers.push({ questionId: question.id, answer });
  }
  if (requireAll && seen.size !== expected.size) return null;
  return answers;
}

function createSectionResult(questions: MegaExamStoredQuestion[], section: SectionNumber, answers: MegaExamAnswerInput[]): MegaExamSectionResult {
  const answerById = new Map(answers.map((answer) => [answer.questionId, answer.answer]));
  const sectionQuestions = questions.filter((question) => question.section === section);
  const resultAnswers: MegaExamResultAnswer[] = sectionQuestions.map((question) => {
    const selectedAnswer = answerById.get(question.id) ?? "";
    return {
      questionId: question.id,
      wordId: question.wordId,
      word: question.word,
      type: question.type,
      prompt: question.prompt,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      isCorrect: [question.correctAnswer, ...question.acceptedAnswers].some((answer) => normalized(answer) === normalized(selectedAnswer)),
      explanation: question.explanation,
    };
  });
  const correctCount = resultAnswers.filter((answer) => answer.isCorrect).length;
  return {
    section,
    wordCount: new Set(sectionQuestions.map((question) => question.wordId)).size,
    questionCount: sectionQuestions.length,
    correctCount,
    accuracy: sectionQuestions.length ? Math.round(correctCount / sectionQuestions.length * 100) : 0,
    answers: resultAnswers,
  };
}

async function getAttempt(userId: string, examId: string) {
  return prisma.userProgramMegaExamAttempt.findUnique({
    where: { userId_examId: { userId, examId } },
    select: {
      id: true, status: true, questionSnapshot: true, sectionOneDraft: true,
      sectionOneResult: true, sectionTwoDraft: true, sectionTwoResult: true,
      startedAt: true, sectionOneCompletedAt: true, completedAt: true,
    },
  });
}

async function haveCompletedAllProgramLessons(programId: string, userId: string) {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: {
      lessons: {
        where: { lesson: { status: "PUBLISHED" } },
        select: {
          lesson: { select: { progress: { where: { userId }, select: { status: true } } } },
        },
      },
    },
  });
  return Boolean(program?.lessons.length && program.lessons.every((membership) => membership.lesson.progress[0]?.status === "COMPLETED"));
}

async function responseFor(programId: string, userId: string, createAttempt: boolean): Promise<StudentMegaExamResponse | null> {
  const program = await loadReadyExam(programId, userId);
  if (!program || !program.megaExam || program.megaExam.status !== "READY") return null;
  const totalLessons = program.lessons.length;
  const lessonsCompleted = program.lessons.filter((membership) => membership.lesson.progress[0]?.status === "COMPLETED").length;
  const isUnlocked = totalLessons > 0 && lessonsCompleted === totalLessons;
  const orderedWords = orderedUniqueWords(program);
  const questionWordIds = new Set(program.megaExam.questions.map((question) => question.wordId));
  const examWords = orderedWords.filter((word) => questionWordIds.has(word.id));
  const initialMetadata = {
    totalWords: examWords.length,
    sectionOneWordCount: Math.floor(examWords.length / 2),
    sectionTwoWordCount: examWords.length - Math.floor(examWords.length / 2),
    questionCount: program.megaExam.questions.length,
  };
  if (!isUnlocked) {
    return {
      program: { id: program.id, title: program.title, isUnlocked, lessonsCompleted, totalLessons },
      exam: { id: program.megaExam.id, title: program.megaExam.title, ...initialMetadata },
      attempt: null,
    };
  }
  const currentAttempt = await getAttempt(userId, program.megaExam.id);
  let attempt = currentAttempt;
  if (!attempt && createAttempt) {
    const snapshot = createSnapshot(program, userId);
    attempt = await prisma.userProgramMegaExamAttempt.upsert({
      where: { userId_examId: { userId, examId: program.megaExam.id } },
      create: { userId, programId: program.id, examId: program.megaExam.id, questionSnapshot: snapshot as unknown as Prisma.InputJsonValue },
      update: {},
      select: {
        id: true, status: true, questionSnapshot: true, sectionOneDraft: true,
        sectionOneResult: true, sectionTwoDraft: true, sectionTwoResult: true,
        startedAt: true, sectionOneCompletedAt: true, completedAt: true,
      },
    });
  }
  if (attempt && attempt.status === "IN_PROGRESS") {
    const savedQuestions = parseSnapshot(attempt.questionSnapshot);
    const wordBank = orderedUniqueWords(program).map((word) => word.word);
    const refreshed = refreshAttemptOptions(savedQuestions, wordBank, `${userId}:${program.megaExam.id}`);
    if (refreshed.changed) {
      const drafts = {
        sectionOneDraft: keepValidDraft(attempt.sectionOneDraft, refreshed.questions),
        sectionTwoDraft: keepValidDraft(attempt.sectionTwoDraft, refreshed.questions),
      };
      attempt = await prisma.userProgramMegaExamAttempt.update({
        where: { id: attempt.id },
        data: {
          questionSnapshot: refreshed.questions as unknown as Prisma.InputJsonValue,
          sectionOneDraft: drafts.sectionOneDraft as unknown as Prisma.InputJsonValue,
          sectionTwoDraft: drafts.sectionTwoDraft as unknown as Prisma.InputJsonValue,
        },
        select: {
          id: true, status: true, questionSnapshot: true, sectionOneDraft: true,
          sectionOneResult: true, sectionTwoDraft: true, sectionTwoResult: true,
          startedAt: true, sectionOneCompletedAt: true, completedAt: true,
        },
      });
    }
  }
  const attemptQuestions = attempt ? parseSnapshot(attempt.questionSnapshot) : [];
  const metadata = attempt ? sectionMetadata(attemptQuestions) : initialMetadata;
  return {
    program: { id: program.id, title: program.title, isUnlocked, lessonsCompleted, totalLessons },
    exam: { id: program.megaExam.id, title: program.megaExam.title, ...metadata },
    attempt: attempt ? publicAttempt(attempt) : null,
  };
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ programId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;
  const { programId } = await params;
  if (!OBJECT_ID.test(programId)) return NextResponse.json({ message: "Invalid program ID." }, { status: 400 });
  try {
    const response = await responseFor(programId, auth.user.id, false);
    return response ? NextResponse.json(response) : NextResponse.json({ message: "This program does not have a ready mega exam." }, { status: 404 });
  } catch (error) {
    console.error("GET STUDENT PROGRAM MEGA EXAM ERROR:", error);
    return NextResponse.json({ message: "Could not load this program exam." }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ programId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;
  const { programId } = await params;
  if (!OBJECT_ID.test(programId)) return NextResponse.json({ message: "Invalid program ID." }, { status: 400 });
  try {
    const response = await responseFor(programId, auth.user.id, true);
    if (!response) return NextResponse.json({ message: "This program does not have a ready mega exam." }, { status: 404 });
    if (!response.program.isUnlocked) return NextResponse.json({ message: "Complete every lesson in this program to unlock its mega exam." }, { status: 403 });
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("MEGA_EXAM_")) {
      return NextResponse.json({ message: "This exam needs more verified questions or answer choices. Ask an admin to review its setup." }, { status: 409 });
    }
    console.error("START STUDENT PROGRAM MEGA EXAM ERROR:", error);
    return NextResponse.json({ message: "Could not start this program exam." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ programId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "user");
  if (!auth.ok) return auth.response;
  const { programId } = await params;
  if (!OBJECT_ID.test(programId)) return NextResponse.json({ message: "Invalid program ID." }, { status: 400 });
  if (!(await haveCompletedAllProgramLessons(programId, auth.user.id))) {
    return NextResponse.json({ message: "Complete every lesson in this program to unlock its mega exam." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "Invalid exam submission." }, { status: 400 });
  const payload = body as Record<string, unknown>;
  const attemptId = typeof payload.attemptId === "string" ? payload.attemptId : "";
  const section = payload.section;
  const action = payload.action;
  if (!OBJECT_ID.test(attemptId) || (section !== 1 && section !== 2) || (action !== "SAVE_DRAFT" && action !== "SUBMIT_SECTION")) {
    return NextResponse.json({ message: "Invalid exam section submission." }, { status: 400 });
  }
  try {
    const attempt = await prisma.userProgramMegaExamAttempt.findFirst({
      where: { id: attemptId, userId: auth.user.id, programId },
      select: {
        id: true, examId: true, status: true, questionSnapshot: true,
        sectionOneResult: true, sectionTwoResult: true,
      },
    });
    if (!attempt) return NextResponse.json({ message: "Exam attempt not found." }, { status: 404 });
    const questions = parseSnapshot(attempt.questionSnapshot);
    const existingResult = section === 1 ? parseResult(attempt.sectionOneResult) : parseResult(attempt.sectionTwoResult);
    if (action === "SUBMIT_SECTION" && existingResult) {
      const latest = await getAttempt(auth.user.id, attempt.examId);
      return latest ? NextResponse.json({ attempt: publicAttempt(latest), result: existingResult }) : NextResponse.json({ message: "Exam attempt not found." }, { status: 404 });
    }
    if (section === 2 && !parseResult(attempt.sectionOneResult)) return NextResponse.json({ message: "Finish section one before opening section two." }, { status: 409 });
    if (section === 1 && parseResult(attempt.sectionOneResult)) return NextResponse.json({ message: "Section one has already been submitted." }, { status: 409 });
    if (attempt.status === "COMPLETED") return NextResponse.json({ message: "This exam is already complete." }, { status: 409 });

    const answers = validateAnswerPayload(payload.answers, questions, section, action === "SUBMIT_SECTION");
    if (!answers) return NextResponse.json({ message: action === "SUBMIT_SECTION" ? "Answer every question in this section before submitting." : "Some saved answers are invalid. Reload this exam and try again." }, { status: 400 });

    if (action === "SAVE_DRAFT") {
      await prisma.userProgramMegaExamAttempt.update({
        where: { id: attempt.id },
        data: section === 1
          ? { sectionOneDraft: answers as unknown as Prisma.InputJsonValue }
          : { sectionTwoDraft: answers as unknown as Prisma.InputJsonValue },
      });
      return NextResponse.json({ saved: true });
    }

    const result = createSectionResult(questions, section, answers);
    const data = section === 1
      ? { sectionOneDraft: answers as unknown as Prisma.InputJsonValue, sectionOneResult: result as unknown as Prisma.InputJsonValue, sectionOneCompletedAt: new Date() }
      : { sectionTwoDraft: answers as unknown as Prisma.InputJsonValue, sectionTwoResult: result as unknown as Prisma.InputJsonValue, status: "COMPLETED" as const, completedAt: new Date() };
    await prisma.userProgramMegaExamAttempt.update({ where: { id: attempt.id }, data });
    const updatedAttempt = await getAttempt(auth.user.id, attempt.examId);
    return updatedAttempt ? NextResponse.json({ attempt: publicAttempt(updatedAttempt), result }) : NextResponse.json({ message: "Exam attempt not found." }, { status: 404 });
  } catch (error) {
    console.error("SAVE STUDENT PROGRAM MEGA EXAM ANSWERS ERROR:", error);
    return NextResponse.json({ message: "Could not save these exam answers." }, { status: 500 });
  }
}
