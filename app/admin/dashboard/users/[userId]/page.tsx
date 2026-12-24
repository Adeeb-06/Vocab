import StudentProfile from "@/components/admin/users/student-profile";

export default async function AdminStudentProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  return <StudentProfile userId={userId} />;
}
