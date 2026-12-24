"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";

import { auth } from "@/lib/firebase";
import DashboardSidebar from "@/components/dashbaord/dashboard-sidebar";
import { MemoraLoader } from "@/components/ui/memora-loader";
import { FiBookOpen, FiCheckSquare, FiGrid, FiLayers, FiList, FiTarget, FiUsers } from "react-icons/fi";

export default function AdminClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        router.replace("/auth");
        return;
      }

      setUser(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [router]);

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/session", {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Could not clear session.");
      }

      await signOut(auth);
      router.replace("/auth");
      router.refresh();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  if (loading || !user) {
    return <MemoraLoader fullScreen label="Loading admin workspace" />;
  }

  const displayName = user.displayName || "Admin";

  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

 const links = [
  {
    label: "Dashboard",
    href: "/admin/dashboard",
    icon: FiGrid,
  },
  {
    label: "Users",
    href: "/admin/dashboard/users",
    icon: FiUsers,
  },
  {
    label: "Words Review",
    href: "/admin/dashboard/words",
    icon: FiCheckSquare,
  },
  {
    label: "Clozes Review",
    href: "/admin/dashboard/clozes",
    icon: FiList,
  },
  {
    label: "Word Lists",
    href: "/admin/dashboard/word-lists",
    icon: FiLayers,
  },
  {
    label: "Lessons",
    href: "/admin/dashboard/lesson",
    icon: FiBookOpen,
  },
  {
    label: "Programs",
    href: "/admin/dashboard/programs",
    icon: FiTarget,
  },
];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <DashboardSidebar
        user={user}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        links={links}
      />

      <div className="min-h-screen pb-20 md:pb-0 md:pl-[5.25rem] lg:pl-64">
        <header className="sticky top-0 z-30 flex h-[4.5rem] items-center justify-between border-b border-border/80 bg-card/90 px-4 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-xl border border-border p-2.5 text-primary transition hover:bg-sage md:hidden"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-5 w-5"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div>
              <p className="text-sm font-bold text-foreground sm:text-base">Admin Dashboard</p>
              <p className="hidden text-xs text-muted sm:block">
                Administration panel
              </p>
            </div>
          </div>

          {user.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.photoURL} alt="Profile" referrerPolicy="no-referrer" className="h-10 w-10 rounded-full border-2 border-card object-cover shadow-sm" />
          ) : (
            <span aria-label={displayName} className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-white ring-2 ring-soft-green">{initials || "A"}</span>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-10 lg:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
