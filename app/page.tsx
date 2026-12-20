import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getDashboardPath } from "@/lib/server-auth";

async function HomeRedirect(): Promise<ReactNode> {
  const destination = await getDashboardPath();
  redirect(destination);
}

export default function Home() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-background px-4 text-sm font-medium text-muted">Opening Memora…</main>}>
      <HomeRedirect />
    </Suspense>
  );
}
