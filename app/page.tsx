import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getDashboardPath } from "@/lib/server-auth";
import { MemoraLoader } from "@/components/ui/memora-loader";

async function HomeRedirect(): Promise<ReactNode> {
  const destination = await getDashboardPath();
  redirect(destination);
}

export default function Home() {
  return (
    <Suspense fallback={<MemoraLoader fullScreen label="Opening Memora" />}>
      <HomeRedirect />
    </Suspense>
  );
}
