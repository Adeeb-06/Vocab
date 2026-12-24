import RecallDayDetail from "@/components/admin/users/recall-day-detail";

export default async function AdminStudentRecallDayPage({ params }: { params: Promise<{ userId: string; dateKey: string }> }) {
  const { userId, dateKey } = await params;
  return <RecallDayDetail userId={userId} dateKey={dateKey} />;
}
