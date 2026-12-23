import LessonExperience from "@/components/students/lessons/lesson-experience";

export default async function StudentLessonRoute({
  params,
  searchParams,
}: {
  params: Promise<{ lessonId: string }>;
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const [{ lessonId }, query] = await Promise.all([params, searchParams]);
  const requestedMode = Array.isArray(query.mode) ? query.mode[0] : query.mode;
  const mode = requestedMode === "retake" || requestedMode === "results" ? requestedMode : "lesson";

  return <LessonExperience lessonId={lessonId} mode={mode} />;
}
