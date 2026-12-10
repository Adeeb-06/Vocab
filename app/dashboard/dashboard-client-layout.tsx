
"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import {
  FiGrid,
  FiBookOpen,
  FiRefreshCw,
} from "react-icons/fi";

import { auth } from "@/lib/firebase";
import DashboardSidebar from "@/components/dashbaord/dashboard-sidebar";

const dashboardLinks = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: FiGrid,
  },
  {
    label: "My Lessons",
    href: "/dashboard/lessons",
    icon: FiBookOpen,
  },
  {
    label: "Active Recall",
    href: "/dashboard/active-recall",
    icon: FiRefreshCw,
  },
];
export default function DashboardLayout({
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
    await signOut(auth);
    router.replace("/auth");
  }

  if (loading || !user) {
    return null;
  }

  const displayName = user.displayName || "User";

  const avatarFallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    displayName
  )}&background=eeeef2&color=27272a`;

  return (
    <div className="min-h-screen bg-[#f8f8fa] text-zinc-900">
      <DashboardSidebar
        user={user}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        links={dashboardLinks}
      />

      <div className="min-h-screen lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between border-b border-zinc-200/70 bg-white/90 px-5 backdrop-blur-xl sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="rounded-lg border border-zinc-200 p-2 text-zinc-600 transition hover:bg-zinc-50 lg:hidden"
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
              <p className="text-sm font-semibold">My Learning</p>
              <p className="hidden text-xs text-zinc-400 sm:block">
                Your personal learning space
              </p>
            </div>
          </div>

          <Image
            src={user.photoURL || avatarFallback}
            alt="Profile"
            width={36}
            height={36}
            unoptimized
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-full border border-zinc-200 object-cover"
          />
        </header>

        <main className="mx-auto w-full max-w-6xl px-5 py-10 sm:px-8 sm:py-12 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
