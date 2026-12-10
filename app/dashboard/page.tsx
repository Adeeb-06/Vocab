"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  FiArrowRight,
  FiCheckCircle,
  FiClock,
  FiLayers,
  FiRefreshCw,
  FiTrendingUp,
} from "react-icons/fi";
import { fetchActiveRecallSession } from "@/lib/student/active-recall";
import { fetchStudentLessons } from "@/lib/student/lessons";

export default function DashboardPage() {
  const lessonsQuery = useQuery({
    queryKey: ["student", "lessons"],
    queryFn: fetchStudentLessons,
    staleTime: 30_000,
  });
  const recallQuery = useQuery({
    queryKey: ["student", "active-recall"],
    queryFn: fetchActiveRecallSession,
    staleTime: 30_000,
  });

  const programs = lessonsQuery.data?.wordLists ?? [];
  const lessons = programs.flatMap((program) => program.lessons);
  const completedCount = lessons.filter((lesson) => lesson.isCompleted).length;
  const inProgressCount = lessons.filter((lesson) => lesson.status === "IN_PROGRESS").length;
  const totalWords = programs.reduce((total, program) => total + program.stats.totalWords, 0);
  const completion = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;
  const continueLesson = lessonsQuery.data?.continueLesson;
  const dueCount = recallQuery.data?.words.length ?? 0;
  const nextSession = recallQuery.data?.upcoming[0];

  const stats = [
    { label: "Lessons completed", value: `${completedCount}/${lessons.length}`, icon: FiCheckCircle, tone: "text-emerald-600 bg-emerald-50" },
    { label: "In progress", value: String(inProgressCount), icon: FiClock, tone: "text-violet-600 bg-violet-50" },
    { label: "Words in your program", value: String(totalWords), icon: FiLayers, tone: "text-blue-600 bg-blue-50" },
    { label: "Overall progress", value: `${completion}%`, icon: FiTrendingUp, tone: "text-amber-600 bg-amber-50" },
  ];

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-violet-600">Your learning</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900">Learning overview</h1>
        <p className="mt-2 text-sm text-zinc-500">A clear view of your lessons, progress, and daily review.</p>
      </header>

      {lessonsQuery.isLoading ? (
        <div className="h-48 animate-pulse rounded-3xl bg-zinc-200" />
      ) : lessonsQuery.isError ? (
        <section className="rounded-2xl border border-red-100 bg-red-50 p-6 text-sm text-red-800" role="alert">
          Couldn’t load your learning overview. Visit <Link className="font-semibold underline" href="/dashboard/lessons">My Lessons</Link> to try again.
        </section>
      ) : (
        <>
          <section className="flex flex-col justify-between gap-6 rounded-3xl bg-zinc-900 p-6 text-white sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-xl">
              <p className="text-sm font-semibold text-violet-300">{continueLesson ? "PICK UP WHERE YOU LEFT OFF" : "READY WHEN YOU ARE"}</p>
              <h2 className="mt-2 text-2xl font-bold">{continueLesson?.lesson.title ?? "Build your vocabulary one lesson at a time"}</h2>
              <p className="mt-2 text-sm text-zinc-300">{continueLesson ? `${continueLesson.wordListTitle} · ${continueLesson.lesson.wordCount} words${continueLesson.lesson.status === "IN_PROGRESS" ? " · Your progress is saved" : ""}` : "Choose a lesson and start learning at your own pace."}</p>
            </div>
            <Link href={continueLesson ? `/dashboard/lessons/${continueLesson.lesson.id}` : "/dashboard/lessons"} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-400">
              {continueLesson?.lesson.status === "IN_PROGRESS" ? "Continue lesson" : "Browse lessons"}<FiArrowRight />
            </Link>
          </section>

          <section aria-label="Learning statistics" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ label, value, icon: Icon, tone }) => (
              <article key={label} className="rounded-2xl border border-zinc-200 bg-white p-5">
                <div className="flex items-center justify-between gap-3"><p className="text-sm text-zinc-500">{label}</p><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}><Icon size={18} /></span></div>
                <p className="mt-4 text-2xl font-bold text-zinc-900">{value}</p>
              </article>
            ))}
          </section>

          <section className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4"><div><h2 className="text-lg font-bold text-zinc-900">Program progress</h2><p className="mt-1 text-sm text-zinc-500">See how far you’ve moved through each program.</p></div><Link href="/dashboard/lessons" className="shrink-0 text-sm font-semibold text-violet-700 hover:text-violet-900">All lessons</Link></div>
              {programs.length ? <div className="mt-6 space-y-5">{programs.map((program) => (
                <div key={program.wordList.id}>
                  <div className="flex items-end justify-between gap-3"><p className="truncate text-sm font-semibold text-zinc-800">{program.wordList.title}</p><p className="shrink-0 text-xs text-zinc-500">{program.stats.completedLessons} of {program.stats.totalLessons} lessons</p></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-violet-600 transition-all" style={{ width: `${program.stats.completionPercentage}%` }} /></div>
                  <p className="mt-1.5 text-xs text-zinc-500">{program.stats.completionPercentage}% complete · {program.stats.totalWords} words</p>
                </div>
              ))}</div> : <p className="mt-5 rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500">Your programs and lesson progress will appear here after you’re enrolled.</p>}
            </div>

            <Link href="/dashboard/active-recall" className="group rounded-2xl border border-violet-100 bg-violet-50/70 p-5 transition hover:border-violet-200 hover:bg-violet-50 sm:p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm"><FiRefreshCw size={20} /></div>
              <h2 className="mt-5 text-lg font-bold text-zinc-900">Active Recall</h2>
              <p className="mt-1 text-sm leading-6 text-zinc-600">Review scheduled words to help keep them fresh.</p>
              <p className="mt-5 text-2xl font-bold text-violet-800">{recallQuery.isLoading ? "…" : dueCount}</p>
              <p className="text-xs text-zinc-500">{dueCount === 1 ? "word ready today" : "words ready today"}</p>
              {nextSession && <p className="mt-3 text-xs text-zinc-500">Next session unlocks {nextSession.date}</p>}
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-violet-800">Open today’s review <FiArrowRight className="transition group-hover:translate-x-1" /></span>
            </Link>
          </section>
        </>
      )}
    </div>
  );
}
