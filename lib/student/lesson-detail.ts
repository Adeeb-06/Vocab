export interface LessonCloze {
  id: string;
  pattern: string;
  prompt: string;
  difficultyLevel: number;
}

export interface LessonExample {
  id: string;
  sentence: string;
}

export interface LessonSense {
  partOfSpeech: string;
  meaningEn: string;
  meaningBn: string;
  synonyms: string[];
  antonyms: string[];
  collocations: string[];
  examples: LessonExample[];
}

export interface LessonWord {
  id: string;
  word: string;
  ipa: string | null;
  audioUrl: string | null;
  difficulty: number | null;
  senses: LessonSense[];
  clozes: LessonCloze[];
}

export interface LessonItem {
  id: string;
  lessonOrder: number | null;
  word: LessonWord;
}

export interface LessonDetail {
  id: string;
  title: string;
  description: string | null;
  lessonNumber: number;
  items: LessonItem[];
}

export interface LessonDetailResponse {
  lesson: LessonDetail;
  progress: {
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    score: number | null;
    lessonState: LessonResumeState | null;
    startedAt: string | null;
    completedAt: string | null;
  } | null;
}

export interface LessonClozeAnswerResult {
  id: string;
  prompt: string;
  answer: string;
  correctAnswer: string;
  explanation: string | null;
  isCorrect: boolean;
}

export interface LessonResumeState {
  stage: number;
  learningIndex: number;
  practiceIndex: number;
  practiceRetryIds: string[];
  practiceCorrect: number;
  practiceFirstPassMisses: string[];
  practiceRetryMisses: string[];
  practiceAnswer: string;
  practiceFeedback: boolean | null;
  clozeIndex: number;
  clozeAnswers: LessonClozeAnswerResult[];
  clozeAnswer: string;
  clozeResult: LessonClozeAnswerResult | null;
}

export function createLessonResumeState(): LessonResumeState {
  return {
    stage: 0,
    learningIndex: 0,
    practiceIndex: 0,
    practiceRetryIds: [],
    practiceCorrect: 0,
    practiceFirstPassMisses: [],
    practiceRetryMisses: [],
    practiceAnswer: "",
    practiceFeedback: null,
    clozeIndex: 0,
    clozeAnswers: [],
    clozeAnswer: "",
    clozeResult: null,
  };
}

export async function fetchLessonDetail(
  lessonId: string
): Promise<LessonDetailResponse> {
  const response = await fetch(`/api/student/lessons/${lessonId}`, {
    credentials: "include",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Failed to load lesson.");
  }

  return data;
}

export async function startStudentLesson(lessonId: string) {
  const response = await fetch(
    `/api/student/lessons/${lessonId}/start`,
    {
      method: "POST",
      credentials: "include",
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not start lesson.");
  }

  return data;
}

export async function saveStudentLessonState(
  lessonId: string,
  lessonState: LessonResumeState
) {
  const response = await fetch(`/api/student/lessons/${lessonId}/start`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lessonState }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Could not save your lesson progress.");
  }

  return data;
}

export async function submitLessonCloze(
  lessonId: string,
  clozeId: string,
  answer: string
) {
  const response = await fetch(
    `/api/student/lessons/${lessonId}/cloze`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clozeId, answer }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not submit your answer.");
  }

  return data as {
    isCorrect: boolean;
    correctAnswer: string;
    explanation?: string | null;
    updateReason?: string;
  };
}

export async function completeStudentLesson(
  lessonId: string,
  score: number
) {
  const response = await fetch(
    `/api/student/lessons/${lessonId}/complete`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ score }),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Could not complete lesson.");
  }

  return data;
}
