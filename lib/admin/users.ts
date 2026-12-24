export interface AdminStudentSummary {
  id: string;
  name: string;
  email: string;
  image: string | null;
  createdAt: string;
  lessonCount: number;
  trackedWordCount: number;
  lastActiveDate: string | null;
}

export interface AdminStudentsResponse {
  users: AdminStudentSummary[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  summary: { totalStudents: number; activeLast7Days: number };
}

export interface AdminStudentProfile {
  user: { id: string; name: string; email: string; image: string | null; createdAt: string };
  study: {
    lifetimeSeconds: number;
    todaySeconds: number;
    last14Days: Array<{ dateKey: string; learningSeconds: number }>;
  };
  vocabulary: {
    tracked: number;
    learned: number;
    recalling: number;
    mastery: number;
    withPastLapses: number;
    dueForRecall: number;
  };
  recall: {
    attempts: number;
    correct: number;
    accuracy: number | null;
    session: null | {
      status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
      dateKey: string;
      stage: { index: number; label: string } | null;
      startedAt: string | null;
      completedAt: string | null;
      updatedAt: string;
    };
  };
  lessons: {
    completed: number;
    inProgress: Array<{
      id: string;
      title: string;
      lessonNumber: number;
      collectionTitle: string;
      score: number | null;
      stage: { index: number; label: string } | null;
      startedAt: string | null;
      updatedAt: string;
    }>;
  };
}

export interface AdminLessonResultsResponse {
  student: { id: string; name: string };
  results: Array<{
    id: string;
    title: string;
    lessonNumber: number;
    collectionTitle: string;
    completedAt: string | null;
    score: number | null;
    practice: { correct: number; total: number } | null;
    connections: { correct: number; total: number } | null;
    cloze: { correct: number; total: number } | null;
    reviewWords: string[];
    extraCareWords: string[];
  }>;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface AdminRecallResultsResponse {
  student: { id: string; name: string };
  currentSession: null | {
    dateKey: string;
    status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
    wordCount: number;
    startedAt: string | null;
    completedAt: string | null;
    updatedAt: string;
  };
  upcomingSessions: Array<{ dateKey: string; wordCount: number; status: "LOCKED" }>;
  sessions: Array<{ dateKey: string; questionCount: number; correctCount: number; accuracy: number; completedAt: string }>;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface AdminRecallDayDetail {
  student: { id: string; name: string };
  dateKey: string;
  questionCount: number;
  correctCount: number;
  accuracy: number;
  answers: Array<{
    id: string;
    word: string;
    prompt: string;
    answer: string;
    correctAnswer: string;
    explanation: string | null;
    isCorrect: boolean;
    answeredAt: string;
  }>;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || "Could not load student data.");
  return data as T;
}

export async function fetchAdminStudents(params: { page: number; search: string }): Promise<AdminStudentsResponse> {
  const searchParams = new URLSearchParams({ page: String(params.page), pageSize: "20", search: params.search });
  return parseResponse(await fetch(`/api/admin/users?${searchParams}`, { credentials: "include", cache: "no-store" }));
}

export async function fetchAdminStudentProfile(userId: string): Promise<AdminStudentProfile> {
  return parseResponse(await fetch(`/api/admin/users/${userId}`, { credentials: "include", cache: "no-store" }));
}

export async function fetchAdminLessonResults(userId: string, page: number): Promise<AdminLessonResultsResponse> {
  return parseResponse(await fetch(`/api/admin/users/${userId}/lesson-results?page=${page}`, { credentials: "include", cache: "no-store" }));
}

export async function fetchAdminRecallResults(userId: string, page: number): Promise<AdminRecallResultsResponse> {
  return parseResponse(await fetch(`/api/admin/users/${userId}/recall-results?page=${page}`, { credentials: "include", cache: "no-store" }));
}

export async function fetchAdminRecallDayDetail(userId: string, dateKey: string): Promise<AdminRecallDayDetail> {
  return parseResponse(await fetch(`/api/admin/users/${userId}/recall-results/${dateKey}`, { credentials: "include", cache: "no-store" }));
}
