import ProgramMegaExam from "@/components/students/mega-exam/program-mega-exam";

export default async function ProgramMegaExamPage({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  return <ProgramMegaExam programId={programId} />;
}
