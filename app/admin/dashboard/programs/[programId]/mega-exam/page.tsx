import MegaExamEditor from "@/components/admin/programs/mega-exam-editor";

export default async function AdminProgramMegaExamPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  return <MegaExamEditor programId={programId} />;
}
