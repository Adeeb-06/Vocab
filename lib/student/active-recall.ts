import type {
  LessonClozeAnswerResult,
  LessonClozeAssessmentResult,
  LessonClozeSubmission,
  LessonWord,
} from "@/lib/student/lesson-detail";

export interface ActiveRecallState {
  stage: 0 | 1 | 2;
  learningIndex: number;
  clozeIndex: number;
  clozeWordListUses: number;
  clozeAnswers: LessonClozeAnswerResult[];
  clozeAnswer: string;
  clozeResult: LessonClozeAnswerResult | null;
}

export interface ActiveRecallSessionResponse {
  today: string;
  reviewDays: string[];
  session: {
    id: string;
    dateKey: string;
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    state: ActiveRecallState | null;
    completedAt: string | null;
  };
  words: LessonWord[];
  unavailableWordCount: number;
  upcoming: Array<{ date: string; wordCount: number }>;
}

export function createActiveRecallState(): ActiveRecallState {
  return {
    stage: 0,
    learningIndex: 0,
    clozeIndex: 0,
    clozeWordListUses: 0,
    clozeAnswers: [],
    clozeAnswer: "",
    clozeResult: null,
  };
}

async function readResponse<T>(response: Response, fallback: string): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || fallback);
  return data as T;
}

export async function fetchActiveRecallSession(): Promise<ActiveRecallSessionResponse> {
  return readResponse(
    await fetch("/api/student/active-recall", { credentials: "include" }),
    "Could not load today’s active recall session.",
  );
}

export async function startActiveRecallSession(sessionId: string): Promise<void> {
  const response = await fetch("/api/student/active-recall", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, state: createActiveRecallState() }),
  });
  await readResponse(response, "Could not start today’s active recall.");
}

export async function saveActiveRecallState(
  sessionId: string,
  state: ActiveRecallState,
): Promise<{ status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" }> {
  return readResponse(
    await fetch("/api/student/active-recall", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, state }),
    }),
    "Could not save your active recall progress.",
  );
}

export async function submitActiveRecall(
  sessionId: string,
  answers: LessonClozeSubmission[],
): Promise<LessonClozeAssessmentResult> {
  return readResponse(
    await fetch("/api/student/active-recall/review", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, answers }),
    }),
    "Could not submit today’s active recall.",
  );
}
