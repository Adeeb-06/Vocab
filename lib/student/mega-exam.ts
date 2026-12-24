export type MegaExamQuestionType = "SYNONYM" | "CLOZE";
export type MegaExamAttemptStatus = "IN_PROGRESS" | "COMPLETED";

export interface MegaExamPublicQuestion {
  id: string;
  wordId: string;
  word: string;
  type: MegaExamQuestionType;
  prompt: string;
  options: string[];
  section: 1 | 2;
}

export interface MegaExamStoredQuestion extends MegaExamPublicQuestion {
  correctAnswer: string;
  acceptedAnswers: string[];
  explanation: string | null;
}

export interface MegaExamAnswerInput {
  questionId: string;
  answer: string;
}

export interface MegaExamResultAnswer {
  questionId: string;
  wordId: string;
  word: string;
  type: MegaExamQuestionType;
  prompt: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string | null;
}

export interface MegaExamSectionResult {
  section: 1 | 2;
  wordCount: number;
  questionCount: number;
  correctCount: number;
  accuracy: number;
  answers: MegaExamResultAnswer[];
}

export interface MegaExamAttemptView {
  id: string;
  status: MegaExamAttemptStatus;
  questions: MegaExamPublicQuestion[];
  sectionOneDraft: MegaExamAnswerInput[];
  sectionOneResult: MegaExamSectionResult | null;
  sectionTwoDraft: MegaExamAnswerInput[];
  sectionTwoResult: MegaExamSectionResult | null;
  startedAt: string;
  sectionOneCompletedAt: string | null;
  completedAt: string | null;
}

export interface StudentMegaExamResponse {
  program: { id: string; title: string; isUnlocked: boolean; lessonsCompleted: number; totalLessons: number };
  exam: {
    id: string;
    title: string;
    totalWords: number;
    sectionOneWordCount: number;
    sectionTwoWordCount: number;
    questionCount: number;
  };
  attempt: MegaExamAttemptView | null;
}
