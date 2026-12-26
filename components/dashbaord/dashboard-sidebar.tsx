"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import type { User } from "firebase/auth";
import type { IconType } from "react-icons";
import { FiBookOpen, FiLogOut, FiUser, FiX } from "react-icons/fi";
import { fetchActiveRecallSession } from "@/lib/student/active-recall";

interface DashboardSidebarProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
  links: {
    label: string;
    href: string;
    icon: IconType;
  }[];
}

export default function DashboardSidebar({
  user,
  isOpen,
  onClose,
  onLogout,
  links,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const profileMenuRef = useRef<HTMLDetailsElement>(null);
  const { data: activeRecall } = useQuery({
    queryKey: ["student", "active-recall"],
    queryFn: fetchActiveRecallSession,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
  });
  const hasRecallReady = activeRecall?.session.status !== "COMPLETED"
    && (activeRecall?.words.length ?? 0) > 0;
  const displayName = user.displayName || "User";
  const initials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isActive = (href: string) =>
    href === "/dashboard" || href === "/admin/dashboard"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  const homeHref = links[0]?.href || "/dashboard";

  useEffect(() => {
    const closeMenu = (event: PointerEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        if (profileMenuRef.current) profileMenuRef.current.open = false;
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && profileMenuRef.current?.open) {
        profileMenuRef.current.open = false;
        profileMenuRef.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", closeMenu);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", closeMenu);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <>
      {isOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-foreground/35 backdrop-blur-sm md:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(84vw,18rem)] flex-col border-r border-border bg-card/95 px-3 py-4 shadow-xl shadow-primary/5 backdrop-blur-xl transition-transform duration-300 md:w-[5.25rem] md:translate-x-0 md:px-2 md:shadow-none lg:w-64 lg:px-4 lg:py-5 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-2 py-2 md:h-14 md:justify-center md:px-0 md:py-0 lg:justify-between lg:px-2">
          <Link
            href={homeHref}
            onClick={onClose}
            aria-label="Memora home"
            className="group flex h-14 min-w-0 items-center lg:h-16"
          >
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-sm shadow-primary/20 transition-transform group-hover:scale-105 md:flex lg:hidden">
              <FiBookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <Image
              src="/logo-kairos-trimmed.png"
              alt="KAIROS"
              width={853}
              height={207}
              priority
              sizes="(min-width: 1200px) 224px, 208px"
              className="h-auto w-[var(--sidebar-logo-width)] max-w-full object-contain object-left md:hidden lg:block"
            />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-xl p-2 text-muted transition hover:bg-sage hover:text-foreground md:hidden"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 py-6">
          <p className="mb-3 px-3 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-muted md:sr-only lg:not-sr-only">
            Workspace
          </p>
          <div className="space-y-1.5">
            {links.map(({ label, href, icon: Icon }) => {
              const active = isActive(href);
            const hasDueRecall = href === "/dashboard/active-recall" && hasRecallReady;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                aria-label={hasDueRecall ? `${label}, review session ready today` : label}
                  title={label}
                  className={`group relative flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[0.94rem] font-semibold transition duration-200 md:justify-center md:px-0 lg:justify-start lg:px-3 ${
                    active
                      ? "bg-primary text-white shadow-md shadow-primary/15 before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-accent"
                      : "text-muted hover:bg-sage/75 hover:text-primary"
                  }`}
                >
                  <span className="relative flex shrink-0">
                    <Icon className="h-[1.2rem] w-[1.2rem]" aria-hidden="true" />
                    {hasDueRecall && <span aria-hidden="true" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-accent" />}
                  </span>
                  <span className="md:sr-only lg:not-sr-only">{label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="border-t border-border pt-4">
          <div className="flex min-w-0 items-center gap-3 rounded-2xl bg-sage/65 p-2.5 md:justify-center md:bg-transparent md:p-1 lg:justify-start lg:bg-sage/65 lg:p-2.5">
            {user.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-full border-2 border-card object-cover shadow-sm"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white ring-2 ring-card">
                {initials || "U"}
              </span>
            )}
            <div className="min-w-0 flex-1 md:hidden lg:block">
              <p className="truncate text-sm font-bold text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              aria-label="Log out"
              className="hidden rounded-xl p-2 text-muted transition hover:bg-soft-orange hover:text-error md:inline-flex lg:hidden"
            >
              <FiLogOut className="h-[1.1rem] w-[1.1rem]" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-soft-orange px-3 text-sm font-bold text-error transition hover:brightness-[0.98] md:hidden lg:flex"
          >
            <FiLogOut className="h-4 w-4" aria-hidden="true" />
            <span className="md:hidden lg:inline">Log out</span>
          </button>
        </div>
      </aside>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-2 pt-2 shadow-[0_-8px_28px_rgba(20,38,28,0.08)] backdrop-blur-xl pb-[max(env(safe-area-inset-bottom),0.5rem)] md:hidden"
      >
        <div className="mx-auto flex max-w-xl items-stretch justify-around gap-0.5">
          {links.slice(0, 4).map(({ label, href, icon: Icon }) => {
            const active = isActive(href);
            const hasDueRecall = href === "/dashboard/active-recall" && hasRecallReady;
            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                aria-label={hasDueRecall ? `${label}, review session ready today` : label}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[0.7rem] font-semibold leading-tight transition ${
                  active ? "text-primary" : "text-muted hover:text-primary"
                }`}
              >
                {active && <span className="absolute -top-2 h-[3px] w-9 rounded-full bg-accent" />}
                <span className="relative inline-flex">
                  <Icon className="h-[1.3rem] w-[1.3rem]" aria-hidden="true" />
                  {hasDueRecall && <span aria-hidden="true" className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-card bg-accent" />}
                </span>
                <span className="max-w-full truncate text-[0.65rem]">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <details ref={profileMenuRef} className="fixed right-4 top-6 z-40 md:hidden">
        <summary aria-label="Open profile menu" className="flex h-9 w-9 cursor-pointer list-none items-center justify-center rounded-full border-2 border-card bg-primary text-xs font-bold text-white shadow-md shadow-foreground/15 transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
          {user.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-full w-full rounded-full object-cover" />
          ) : (
            initials || "U"
          )}
        </summary>
        <div aria-label="Account options" className="absolute right-0 top-full z-[60] mt-2 w-56 rounded-2xl border border-border bg-card p-2 shadow-xl shadow-foreground/15">
          <div className="border-b border-border px-3 py-2.5"><p className="truncate text-sm font-bold text-foreground">{displayName}</p><p className="truncate text-xs text-muted">{user.email}</p></div>
          <Link href="/dashboard/profile" onClick={() => { if (profileMenuRef.current) profileMenuRef.current.open = false; }} className="mt-1 flex min-h-11 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold text-foreground transition hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary"><FiUser className="h-4 w-4 text-primary" aria-hidden="true" />Profile</Link>
          <button type="button" onClick={() => { if (profileMenuRef.current) profileMenuRef.current.open = false; onLogout(); }} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-semibold text-error transition hover:bg-soft-orange focus-visible:outline-2 focus-visible:outline-error"><FiLogOut className="h-4 w-4" aria-hidden="true" />Log out</button>
        </div>
      </details>
    </>
  );
}
