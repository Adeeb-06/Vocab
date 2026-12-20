"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { User } from "firebase/auth";
import type { IconType } from "react-icons";
import { FiBookOpen, FiLogOut, FiX } from "react-icons/fi";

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
        <div className="flex h-14 items-center justify-between border-b border-border px-2 pb-4 md:justify-center md:px-0 lg:justify-between lg:px-2">
          <Link
            href={homeHref}
            onClick={onClose}
            aria-label="Memora home"
            className="group flex items-center gap-2.5"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-sm shadow-primary/20 transition-transform group-hover:scale-105">
              <FiBookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[1.35rem] font-bold tracking-[-0.045em] text-primary md:hidden lg:inline">
              memora
            </span>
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
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={onClose}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  className={`group relative flex min-h-12 items-center gap-3 rounded-2xl px-3 text-[0.94rem] font-semibold transition duration-200 md:justify-center md:px-0 lg:justify-start lg:px-3 ${
                    active
                      ? "bg-primary text-white shadow-md shadow-primary/15 before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-accent"
                      : "text-muted hover:bg-sage/75 hover:text-primary"
                  }`}
                >
                  <Icon className="h-[1.2rem] w-[1.2rem] shrink-0" aria-hidden="true" />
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
        <div className="mx-auto flex max-w-xl items-stretch justify-around gap-1">
          {links.slice(0, 5).map(({ label, href, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={onClose}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[0.7rem] font-semibold leading-tight transition ${
                  active ? "text-primary" : "text-muted hover:text-primary"
                }`}
              >
                {active && <span className="absolute -top-2 h-[3px] w-9 rounded-full bg-accent" />}
                <Icon className="h-[1.3rem] w-[1.3rem]" aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
