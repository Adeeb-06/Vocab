export interface StudentTrackedWord {
  id: string;
  word: string;
  meaningEn: string;
  meaningBn: string;
  partOfSpeech: string;
  lessonId: string;
  lessonTitle: string;
  collectionTitle: string;
  lessonNumber: number;
  box: number;
  nextReviewAt: string | null;
  lastReviewedAt: string | null;
  practiceReasons: Array<"practice" | "cloze">;
  practiceCompleted: boolean;
  practiceStateLessonId: string | null;
}

export interface StudentWordListResponse {
  words: StudentTrackedWord[];
  summary: {
    total: number;
    notLearned: number;
    learned: number;
    recalling: number;
    mastery: number;
    needsPractice: number;
    practiceCompleted: number;
  };
}

export async function fetchStudentWordList(): Promise<StudentWordListResponse> {
  const response = await fetch("/api/student/word-list", { credentials: "include" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not load your word list.");
  return data as StudentWordListResponse;
}

export async function setStudentWordPracticeStatus(input: {
  lessonId: string;
  wordId: string;
  done: boolean;
}) {
  const response = await fetch("/api/student/word-list/practice", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Could not update practice status.");
  return data;
}
