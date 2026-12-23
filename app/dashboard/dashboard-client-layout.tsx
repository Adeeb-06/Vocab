
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import {
  FiGrid,
  FiBookOpen,
  FiRefreshCw,
  FiBookmark,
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
    label: "Word List",
    href: "/dashboard/word-list",
    icon: FiBookmark,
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
    try {
      const response = await fetch("/api/auth/session", { method: "DELETE" });
      if (!response.ok) throw new Error("Could not clear the server session.");
      await signOut(auth);
      router.replace("/auth");
      router.refresh();
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  if (loading || !user) {
    return null;
  }

  const displayName = user.displayName || "User";

  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <DashboardSidebar
        user={user}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
        links={dashboardLinks}
      />

      <div className="min-h-screen pb-20 md:pb-0 md:pl-[5.25rem] lg:pl-64">
     
  

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
