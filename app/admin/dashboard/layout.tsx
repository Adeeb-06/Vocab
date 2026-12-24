import { Suspense } from "react";
import AdminClientLayout from "./admin-client-layout";
import { AdminGuard } from "./admin-guard";
import { MemoraLoader } from "@/components/ui/memora-loader";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={<MemoraLoader fullScreen label="Loading dashboard" />}
    >
      <AdminClientLayout>
        <AdminGuard>{children}</AdminGuard>
      </AdminClientLayout>
    </Suspense>
  );
}
