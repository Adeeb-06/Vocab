import type { MegaExamAnswerInput, MegaExamAttemptView, MegaExamSectionResult, StudentMegaExamResponse } from "@/lib/student/mega-exam";

async function readJson<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || "Could not load the mega exam.");
  return data as T;
}

function endpoint(programId: string) {
  return `/api/student/programs/${programId}/mega-exam`;
}

export async function fetchStudentMegaExam(programId: string) {
  return readJson<StudentMegaExamResponse>(await fetch(endpoint(programId), { credentials: "include", cache: "no-store" }));
}

export async function startStudentMegaExam(programId: string) {
  return readJson<StudentMegaExamResponse>(await fetch(endpoint(programId), { method: "POST", credentials: "include" }));
}

export async function saveStudentMegaExamDraft(programId: string, attemptId: string, section: 1 | 2, answers: MegaExamAnswerInput[]) {
  return readJson<{ saved: true }>(await fetch(endpoint(programId), {
    method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "SAVE_DRAFT", attemptId, section, answers }),
  }));
}

export async function submitStudentMegaExamSection(programId: string, attemptId: string, section: 1 | 2, answers: MegaExamAnswerInput[]) {
  return readJson<{ attempt: MegaExamAttemptView; result: MegaExamSectionResult }>(await fetch(endpoint(programId), {
    method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "SUBMIT_SECTION", attemptId, section, answers }),
  }));
}
