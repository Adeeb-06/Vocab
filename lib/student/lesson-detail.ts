export interface LessonCloze {
  id: string;
  pattern: string;
  prompt: string;
  difficultyLevel: number;
  options: string[];
  hint: string | null;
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

export interface RelatedWordAnswerResult {
  wordId: string;
  type: "synonym" | "antonym";
  answer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface LessonResumeState {
  stage: number;
  batchIndex: number;
  learningIndex: number;
  practiceIndex: number;
  practiceRetryIds: string[];
  practiceCorrect: number;
  practiceFirstPassMisses: string[];
  practiceRetryMisses: string[];
  practiceClearedWordIds: string[];
  practiceAnswer: string;
  practiceFeedback: boolean | null;
  batchReviewDone: boolean;
  synonymIndex: number;
  synonymAnswers: RelatedWordAnswerResult[];
  synonymAnswer: string;
  synonymFeedback: boolean | null;
  synonymReviewDone: boolean;
  stageFlowVersion: number;
  clozeIndex: number;
  clozeWordListUses: number;
  clozeOrderVersion: number;
  clozeAnswers: LessonClozeAnswerResult[];
  clozeAnswer: string;
  clozeResult: LessonClozeAnswerResult | null;
}

export function createLessonResumeState(): LessonResumeState {
  return {
    stage: 0,
    batchIndex: 0,
    learningIndex: 0,
    practiceIndex: 0,
    practiceRetryIds: [],
    practiceCorrect: 0,
    practiceFirstPassMisses: [],
    practiceRetryMisses: [],
    practiceClearedWordIds: [],
    practiceAnswer: "",
    practiceFeedback: null,
    batchReviewDone: false,
    synonymIndex: 0,
    synonymAnswers: [],
    synonymAnswer: "",
    synonymFeedback: null,
    synonymReviewDone: false,
    stageFlowVersion: 2,
    clozeIndex: 0,
    clozeWordListUses: 0,
    clozeOrderVersion: 3,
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

export interface LessonClozeSubmission {
  clozeId: string;
  answer: string;
}

export interface LessonClozeAssessmentResult {
  answers: Array<{
    clozeId: string;
    wordId: string;
    prompt: string;
    answer: string;
    correctAnswer: string;
    explanation: string | null;
    isCorrect: boolean;
  }>;
  correctCount: number;
  totalCount: number;
  progress?: Array<{
    wordId: string;
    box: number;
    isMastered: boolean;
    nextReviewAt: string;
    lapses: number;
    updateReason:
      | "RESET_TO_BOX_0"
      | "ADVANCED"
      | "MASTERED"
      | "NOT_DUE"
      | "ALREADY_MASTERED";
  }>;
}

export async function submitLessonClozeAssessment(
  lessonId: string,
  answers: LessonClozeSubmission[]
): Promise<LessonClozeAssessmentResult> {
  const response = await fetch(
    `/api/student/lessons/${lessonId}/cloze/review`,
    {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers }),
    }
  );

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Could not submit the cloze assessment.");
  }

  return data as LessonClozeAssessmentResult;
}

export async function previewLessonClozeAssessment(
  lessonId: string,
  answers: LessonClozeSubmission[]
): Promise<LessonClozeAssessmentResult> {
  const response = await fetch(`/api/student/lessons/${lessonId}/cloze/preview`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ answers }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Could not grade the cloze retake.");
  }

  return data as LessonClozeAssessmentResult;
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
