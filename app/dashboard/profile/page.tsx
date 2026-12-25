"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import { FiArrowLeft, FiMail, FiShield, FiUser } from "react-icons/fi";
import { auth } from "@/lib/firebase";
import PwaInstallCard from "@/components/students/pwa-install-card";

export default function StudentProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(auth, (currentUser) => {
    setUser(currentUser);
    setLoading(false);
  }), []);

  if (loading) return <div className="mx-auto max-w-2xl animate-pulse space-y-4"><div className="h-10 w-48 rounded-xl bg-soft-green" /><div className="h-56 rounded-3xl bg-soft-green" /></div>;
  if (!user) return null;

  const displayName = user.displayName || "Memora learner";
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "M";
  const providers = user.providerData.map(({ providerId }) => providerId === "google.com" ? "Google" : providerId === "password" ? "Email and password" : providerId);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <Link href="/dashboard" className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-muted transition hover:bg-sage hover:text-primary"><FiArrowLeft aria-hidden="true" />Dashboard</Link>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.15em] text-primary">Your account</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Profile</h1>
        <p className="mt-1 text-sm text-muted">Your Memora sign-in details.</p>
      </header>

      <section aria-label="Profile details" className="overflow-hidden rounded-3xl border border-border bg-card">
        <div className="flex items-center gap-4 bg-sage/60 p-5 sm:p-7">
          {user.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-16 w-16 rounded-full border-2 border-card object-cover shadow-sm sm:h-20 sm:w-20" />
          ) : <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-xl font-bold text-white ring-2 ring-card sm:h-20 sm:w-20 sm:text-2xl">{initials}</span>}
          <div className="min-w-0"><h2 className="truncate text-lg font-bold text-foreground sm:text-xl">{displayName}</h2><p className="mt-0.5 truncate text-sm text-muted">{user.email || "No email on this account"}</p></div>
        </div>
        <dl className="divide-y divide-border px-5 sm:px-7">
          <div className="flex items-start gap-3 py-4"><FiUser className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-semibold text-muted">Name</dt><dd className="mt-1 break-words text-sm font-semibold text-foreground">{displayName}</dd></div></div>
          <div className="flex items-start gap-3 py-4"><FiMail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-semibold text-muted">Email</dt><dd className="mt-1 break-all text-sm font-semibold text-foreground">{user.email || "Not provided"}</dd></div></div>
          <div className="flex items-start gap-3 py-4"><FiShield className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><div className="min-w-0"><dt className="text-xs font-semibold text-muted">Sign-in method</dt><dd className="mt-1 text-sm font-semibold text-foreground">{providers.join(", ") || "Memora account"}</dd></div></div>
        </dl>
      </section>

      <PwaInstallCard />
    </div>
  );
}
