"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FiActivity, FiArrowLeft, FiArrowRight, FiBookOpen, FiSearch, FiUsers } from "react-icons/fi";
import { MemoraLoader } from "@/components/ui/memora-loader";
import { fetchAdminStudents } from "@/lib/admin/users";

function formatDate(dateKey: string | null) {
  if (!dateKey) return "No study activity yet";
  return new Intl.DateTimeFormat("en-BD", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Dhaka" }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

function initials(name: string) {
  return name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "S";
}

export default function StudentsDirectory() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const query = useQuery({
    queryKey: ["admin", "students", page, search],
    queryFn: () => fetchAdminStudents({ page, search }),
    placeholderData: keepPreviousData,
    staleTime: 5_000,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnMount: "always",
  });

  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/admin/dashboard" className="mb-3 inline-flex min-h-9 items-center gap-1.5 rounded-lg pr-2 text-xs font-semibold text-muted transition hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"><FiArrowLeft aria-hidden="true" />Admin home</Link>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Learning community</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Students</h1>
          <p className="mt-1 text-sm text-muted">Find a student and review their learning progress. Live refresh every 15 seconds.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:min-w-72 sm:gap-3">
          <div className="rounded-2xl border border-border bg-card px-3 py-3 sm:px-4"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><FiUsers className="text-primary" aria-hidden="true" />Students</div><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{query.data?.summary.totalStudents ?? "—"}</p></div>
          <div className="rounded-2xl border border-border bg-card px-3 py-3 sm:px-4"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><FiActivity className="text-primary" aria-hidden="true" />Active this week</div><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{query.data?.summary.activeLast7Days ?? "—"}</p></div>
        </div>
      </header>

      <section aria-label="Student directory" className="overflow-hidden rounded-2xl border border-border bg-card sm:rounded-3xl">
        <div className="flex flex-col gap-3 border-b border-border p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div><h2 className="text-sm font-bold text-foreground sm:text-base">All students</h2><p className="mt-0.5 text-xs text-muted">{query.data?.pagination.total ?? 0} student profiles</p></div>
          <label className="relative block w-full sm:max-w-sm">
            <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search name or email" aria-label="Search students" className="min-h-11 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm text-foreground outline-none transition placeholder:text-muted/75 focus:border-primary focus:ring-2 focus:ring-primary/10" />
          </label>
        </div>

        {query.isPending ? <MemoraLoader label="Loading students" className="py-16" /> : query.isError ? (
          <div role="alert" className="p-8 text-center"><p className="text-sm font-semibold text-error">Could not load the student directory.</p><p className="mt-1 text-xs text-muted">{query.error.message}</p><button type="button" onClick={() => query.refetch()} className="mt-3 min-h-10 rounded-xl bg-primary px-4 text-sm font-bold text-white">Try again</button></div>
        ) : query.data.users.length === 0 ? (
          <div className="px-5 py-14 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-sage text-primary"><FiUsers aria-hidden="true" /></span><h3 className="mt-3 text-sm font-bold text-foreground">No students found</h3><p className="mt-1 text-xs text-muted">Try another name or email.</p></div>
        ) : (
          <div className="divide-y divide-border">
            {query.data.users.map((student) => (
              <Link key={student.id} href={`/admin/dashboard/users/${student.id}`} className="group flex min-h-[5.5rem] flex-col gap-3 px-3.5 py-3.5 transition-colors hover:bg-background/80 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary sm:flex-row sm:items-center sm:gap-5 sm:px-5 sm:py-4">
                <span className="flex min-w-0 items-center gap-3">
                  {student.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={student.image} alt="" referrerPolicy="no-referrer" className="h-11 w-11 shrink-0 rounded-full border border-border object-cover" />
                  ) : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{initials(student.name)}</span>}
                  <span className="min-w-0"><span className="block truncate text-sm font-bold text-foreground group-hover:text-primary">{student.name}</span><span className="mt-0.5 block truncate text-xs text-muted">{student.email}</span></span>
                </span>
                <span className="grid grid-cols-3 items-center gap-2 pl-14 text-xs sm:ml-auto sm:w-[26rem] sm:pl-0">
                  <span className="inline-flex items-center gap-1.5 text-muted"><FiBookOpen className="shrink-0 text-primary" aria-hidden="true" /><span className="tabular-nums">{student.lessonCount}</span><span className="hidden sm:inline">started</span></span>
                  <span className="text-muted"><strong className="font-bold tabular-nums text-foreground">{student.trackedWordCount}</strong> words tracked</span>
                  <span className="truncate text-muted">{formatDate(student.lastActiveDate)}</span>
                </span>
                <FiArrowRight className="hidden h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-primary sm:block" aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}

        {query.data && query.data.pagination.totalPages > 1 && <div className="flex items-center justify-between border-t border-border px-3.5 py-3.5 sm:px-5"><p className="text-xs tabular-nums text-muted">Page {query.data.pagination.page} of {query.data.pagination.totalPages}</p><div className="flex gap-2"><button type="button" onClick={() => setPage((current) => current - 1)} disabled={page <= 1 || query.isFetching} className="min-h-10 rounded-xl border border-border px-3 text-xs font-semibold text-foreground disabled:opacity-40">Previous</button><button type="button" onClick={() => setPage((current) => current + 1)} disabled={page >= query.data.pagination.totalPages || query.isFetching} className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-primary px-3 text-xs font-semibold text-white disabled:opacity-40">Next<FiArrowRight aria-hidden="true" /></button></div></div>}
      </section>
    </div>
  );
}
