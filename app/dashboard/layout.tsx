import { Suspense } from "react";
import { connection } from "next/server";
import { requirePageRole } from "@/lib/server-auth";
import DashboardClientLayout from "./dashboard-client-layout";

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
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-background px-4 text-sm font-medium text-muted">Preparing your learning space…</div>}>
      <StudentSessionGate>{children}</StudentSessionGate>
    </Suspense>
  );
}
