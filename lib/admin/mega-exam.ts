export interface AdminMegaExamWord {
  id: string;
  word: string;
  hasSynonyms: boolean;
  clozes: Array<{ id: string; prompt: string; pattern: string }>;
}

export interface AdminMegaExamQuestion {
  wordId: string;
  clozeId: string | null;
  type: "SYNONYM" | "CLOZE";
}

export interface AdminMegaExamSetup {
  program: { id: string; title: string };
  words: AdminMegaExamWord[];
  exam: null | { id: string; title: string; status: "DRAFT" | "READY"; questions: AdminMegaExamQuestion[] };
}

async function responseData<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || "Could not save the mega exam.");
  return data as T;
}

export async function fetchAdminMegaExam(programId: string): Promise<AdminMegaExamSetup> {
  return responseData(await fetch(`/api/admin/programs/${programId}/mega-exam`, { cache: "no-store" }));
}

export async function saveAdminMegaExam(programId: string, payload: { title: string; status: "DRAFT" | "READY"; questions: AdminMegaExamQuestion[] }) {
  return responseData<{ message: string; exam: { id: string; title: string; status: "DRAFT" | "READY"; questionCount: number } }>(await fetch(`/api/admin/programs/${programId}/mega-exam`, {
    method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  }));
}
