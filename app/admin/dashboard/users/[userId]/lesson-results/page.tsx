import LessonResultsPage from "@/components/admin/users/lesson-results-page";

export default async function AdminStudentLessonResultsPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <LessonResultsPage userId={userId} />;
}
