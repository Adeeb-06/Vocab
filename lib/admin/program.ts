export interface AdminProgramLessonItem {
  order: number;
  lesson: {
    id: string;
    title: string;
    lessonNumber: number;
    status: "DRAFT" | "PUBLISHED";
    wordList?: { title: string };
  };
}

export interface AdminProgram {
  id: string;
  title: string;
  createdAt: string;
  megaExam?: null | { id: string; title: string; status: "DRAFT" | "READY"; questions: Array<{ id: string }> };
  lessons: AdminProgramLessonItem[];
}

export interface AvailableProgramLesson {
  id: string;
  title: string;
  lessonNumber: number;
  status: "DRAFT" | "PUBLISHED";
  wordList: { title: string };
}

export interface AdminProgramsResponse {
  programs: AdminProgram[];
  availableLessons: AvailableProgramLesson[];
}

export interface SaveProgramPayload {
  title: string;
  lessonIds: string[];
}

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Could not save the program.");
  return data as T;
}

export async function fetchAdminPrograms(): Promise<AdminProgramsResponse> {
  const response = await fetch("/api/admin/programs", { cache: "no-store" });
  return parseResponse<AdminProgramsResponse>(response);
}

export async function saveAdminProgram(payload: SaveProgramPayload, id?: string) {
  const response = await fetch("/api/admin/programs", {
    method: id ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(id ? { ...payload, id } : payload),
  });
  return parseResponse<{ message: string; program: AdminProgram }>(response);
}
