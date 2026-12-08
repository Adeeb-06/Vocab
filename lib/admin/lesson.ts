export type LessonWordListOption = {
  id: string;
  title: string;
  nextLessonNumber: number;
};

export type LessonOptionsResponse = {
  wordLists: LessonWordListOption[];
};

export type AdminLessonWord = {
  id: string;
  word: string;
  difficulty: number | null;
  partOfSpeech: string | null;
  meaningEn: string | null;
  meaningBn: string | null;
};

export type AdminLesson = {
  id: string;
  lessonNumber: number;
  title: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED";
  createdAt: string;
  updatedAt: string;
  wordList: {
    id: string;
    title: string;
    slug: string;
  };
  wordCount: number;
  words: AdminLessonWord[];
};

export type FetchLessonsParams = {
  search?: string;
  wordListId?: string;
  status?: string;
  sortBy?: string;
};

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data as T;
}

export async function fetchLessonOptions(): Promise<LessonOptionsResponse> {
  const response = await fetch("/api/admin/lessons/options", {
    method: "GET",
    cache: "no-store",
  });

  return parseResponse<LessonOptionsResponse>(response);
}

export type CreateLessonPayload = {
  wordListId: string;
  title: string;
};

export async function createLesson(payload: CreateLessonPayload) {
  const response = await fetch("/api/admin/lessons/create-lesson", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  return parseResponse<{
    message: string;
    lesson: {
      id: string;
      lessonNumber: number;
      title: string;
    };
  }>(response);
}

export async function fetchLessons(
  params: FetchLessonsParams = {}
): Promise<{ lessons: AdminLesson[]; total: number }> {
  const query = new URLSearchParams();

  if (params.search) query.set("search", params.search);
  if (params.wordListId && params.wordListId !== "all") {
    query.set("wordListId", params.wordListId);
  }
  if (params.status && params.status !== "all") {
    query.set("status", params.status);
  }
  if (params.sortBy) query.set("sortBy", params.sortBy);

  const response = await fetch(`/api/admin/lessons?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });

  return parseResponse<{ lessons: AdminLesson[]; total: number }>(response);
}

export async function updateLessonStatus(
  id: string,
  status: "DRAFT" | "PUBLISHED"
) {
  const response = await fetch("/api/admin/lessons", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id, status }),
  });

  return parseResponse<{
    message: string;
    lesson: { id: string; title: string; status: "DRAFT" | "PUBLISHED" };
  }>(response);
}

export async function deleteLesson(id: string) {
  const response = await fetch(`/api/admin/lessons?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  return parseResponse<{ message: string }>(response);
}
