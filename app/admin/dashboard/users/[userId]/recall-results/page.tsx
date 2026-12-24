import RecallResultsPage from "@/components/admin/users/recall-results-page";

export default async function AdminStudentRecallResultsPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <RecallResultsPage userId={userId} />;
}
