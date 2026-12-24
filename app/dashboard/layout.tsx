import { Suspense } from "react";
import { connection } from "next/server";
import { requirePageRole } from "@/lib/server-auth";
import DashboardClientLayout from "./dashboard-client-layout";
import { MemoraLoader } from "@/components/ui/memora-loader";

async function StudentSessionGate({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  await requirePageRole("user");
  return <DashboardClientLayout>{children}</DashboardClientLayout>;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<MemoraLoader fullScreen label="Preparing your learning space" />}>
      <StudentSessionGate>{children}</StudentSessionGate>
    </Suspense>
  );
}
