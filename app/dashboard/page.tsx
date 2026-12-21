"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FiArrowRight, FiBookOpen, FiCalendar, FiCheck, FiCheckCircle, FiClock, FiLock, FiRefreshCw, FiTarget } from "react-icons/fi";
import { fetchActiveRecallSession } from "@/lib/student/active-recall";
import { fetchStudentDashboardStats, type StudentDashboardStats } from "@/lib/student/dashboard";
import { fetchStudentLessons, type StudentLesson } from "@/lib/student/lessons";

const lessonStages = ["Learning", "Practice", "Synonyms", "Cloze", "Results"];
const compactStages = ["Learn", "Practice", "Synonyms", "Cloze", "Results"];

function minuteLabel(seconds: number) {
  if (seconds <= 0) return "0 min";
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? "<1 min" : `${minutes} min`;
}

function dayLabel(dateKey: string) {
  return new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

function formatDate(dateKey: string) {
  return new Intl.DateTimeFormat("en-BD", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

function ContinueLearning({ lesson, collectionTitle }: { lesson: StudentLesson | null; collectionTitle: string | null }) {
  const hasLesson = Boolean(lesson);
  const inProgress = lesson?.status === "IN_PROGRESS";
  const stageIndex = Math.min(4, Math.max(0, lesson?.progressStage ?? 0));
  const href = lesson ? `/dashboard/lessons/${lesson.id}` : "/dashboard/lessons";
  const progress = inProgress ? Math.round(((stageIndex + 1) / lessonStages.length) * 100) : 0;

  return (
    <section className="relative isolate overflow-hidden rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 -z-10 h-52 w-52 rounded-full bg-sage/70 blur-2xl sm:h-64 sm:w-64" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
        <div aria-hidden="true" className="flex h-24 w-24 shrink-0 items-center justify-center self-center rounded-[1.7rem] bg-soft-orange sm:h-28 sm:w-28">
          <FiBookOpen className="h-11 w-11 text-primary sm:h-12 sm:w-12" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="inline-flex rounded-full bg-soft-orange px-3 py-1 text-xs font-bold text-primary">{inProgress ? "Continue learning" : hasLesson ? "Your next lesson" : "Learning journey"}</span>
          {lesson ? <><p className="mt-3 text-xs font-semibold text-muted">{collectionTitle} · Lesson {lesson.lessonNumber}</p><h2 className="mt-1 text-xl font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{lesson.title}</h2><p className="mt-1.5 line-clamp-2 text-sm leading-6 text-muted">{lesson.description || `${lesson.wordCount} words to strengthen your vocabulary.`}</p><div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2"><div className="flex min-w-36 flex-1 items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-soft-green"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} /></div><span className="shrink-0 text-xs font-semibold tabular-nums text-muted">{inProgress ? `Step ${stageIndex + 1}/${lessonStages.length}` : `${lesson.wordCount} words`}</span></div>{inProgress && <span className="text-xs font-semibold text-primary">{lessonStages[stageIndex]}</span>}</div></> : <><h2 className="mt-3 text-xl font-bold leading-tight text-foreground sm:text-2xl">Build your vocabulary one lesson at a time.</h2><p className="mt-2 text-sm leading-6 text-muted">Explore your learning programs and find your next step.</p></>}
        </div>
        <Link href={href} className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-sm shadow-primary/15 transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-14 sm:w-auto sm:min-w-48">{inProgress ? "Continue learning" : hasLesson ? "Start lesson" : "Browse lessons"}<FiArrowRight aria-hidden="true" /></Link>
      </div>
    </section>
  );
}

function ProgressOverview({ completion, totalWords, streak }: { completion: number; totalWords: number; streak: number }) {
  return (
    <section aria-label="Learning overview" className="grid gap-4 rounded-3xl border border-border bg-sage/70 p-4 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-5 sm:p-5">
      <div role="img" aria-label={`${completion}% of lessons complete`} className="mx-auto flex h-28 w-28 items-center justify-center rounded-full sm:h-32 sm:w-32" style={{ background: `conic-gradient(var(--primary) ${completion}%, var(--soft-green) ${completion}% 100%)` }}><div className="flex h-[5.7rem] w-[5.7rem] flex-col items-center justify-center rounded-full bg-card sm:h-[6.6rem] sm:w-[6.6rem]"><span className="text-2xl font-bold tabular-nums text-primary sm:text-3xl">{completion}%</span><span className="mt-0.5 text-[0.65rem] font-semibold text-muted">complete</span></div></div>
      <div className="grid grid-cols-2 divide-x divide-primary/10 sm:grid-cols-1 sm:divide-x-0 sm:divide-y sm:divide-primary/10">
        <div className="px-3 py-2 sm:flex sm:items-center sm:gap-3 sm:px-1 sm:py-3"><FiBookOpen className="h-5 w-5 text-primary" aria-hidden="true" /><div className="mt-1 sm:mt-0"><p className="text-lg font-bold tabular-nums text-foreground">{totalWords}</p><p className="text-xs text-muted">Words in your programs</p></div></div>
        <div className="px-3 py-2 sm:flex sm:items-center sm:gap-3 sm:px-1 sm:py-3"><span className="text-xl" aria-hidden="true">✦</span><div className="mt-1 sm:mt-0"><p className="text-lg font-bold tabular-nums text-foreground">{streak} {streak === 1 ? "day" : "days"}</p><p className="text-xs text-muted">Current learning streak</p></div></div>
      </div>
    </section>
  );
}

function MetricCard({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof FiCheckCircle }) {
  return <article className="rounded-2xl border border-border bg-sage/45 p-3.5 sm:p-4"><div className="flex items-center gap-2"><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span className="text-xs font-semibold text-muted">{label}</span></div><p className="mt-3 text-xl font-bold leading-none tabular-nums text-foreground sm:text-2xl">{value}</p><p className="mt-1.5 text-[0.68rem] leading-4 text-muted">{detail}</p></article>;
}

function LearningStats({ stats, completedCount, totalLessons, recallAccuracy }: { stats: StudentDashboardStats | undefined; completedCount: number; totalLessons: number; recallAccuracy: number | null | undefined }) {
  const activity = stats?.weeklyActivity ?? [];
  const maxSeconds = Math.max(...activity.map((day) => day.learningSeconds), 0);
  const daysActive = stats?.daysActive ?? 0;

  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">A little progress, every day</p><h2 className="mt-1 text-lg font-bold text-foreground">Your learning stats</h2></div><span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-muted">Last 7 days</span></div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_0.9fr] lg:items-center">
        <div aria-label="Study time by day for the last seven days" className="min-w-0">
          <div className="grid h-32 grid-cols-7 items-end gap-2 border-b border-border px-1 sm:h-36 sm:gap-3">
            {activity.map((day, index) => {
              const height = day.learningSeconds > 0 ? Math.max(10, (day.learningSeconds / (maxSeconds || 1)) * 100) : 4;
              const isToday = index === activity.length - 1;
              return <div key={day.dateKey} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5" title={`${dayLabel(day.dateKey)}: ${minuteLabel(day.learningSeconds)}`}><span className="text-[0.6rem] font-medium tabular-nums text-muted">{day.learningSeconds > 0 ? minuteLabel(day.learningSeconds) : ""}</span><div className={`w-full max-w-8 rounded-t-md transition-[height] ${day.learningSeconds > 0 ? isToday ? "bg-accent" : "bg-primary/75" : "bg-soft-green/55"}`} style={{ height: `${height}%` }} /><span className={`pb-2 text-[0.65rem] font-semibold ${isToday ? "text-primary" : "text-muted"}`}>{dayLabel(day.dateKey)}</span></div>;
            })}
          </div>
          {!activity.length && <p className="mt-3 text-center text-xs text-muted">Your study time will appear here as you learn.</p>}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          <MetricCard label="Lessons completed" value={String(completedCount)} detail={`of ${totalLessons} lessons`} icon={FiCheckCircle} />
          <MetricCard label="Recall accuracy" value={recallAccuracy === null || recallAccuracy === undefined ? "—" : `${recallAccuracy}%`} detail={recallAccuracy === null || recallAccuracy === undefined ? "No recall results yet" : "Active Recall answers"} icon={FiTarget} />
          <MetricCard label="Today’s study" value={minuteLabel((stats?.todayLearningMinutes ?? 0) * 60)} detail="Time spent in lessons" icon={FiClock} />
          <MetricCard label="Days active" value={String(daysActive)} detail="In the last 30 days" icon={FiCalendar} />
        </div>
      </div>
    </section>
  );
}

function UpcomingReviews({ dueCount, upcoming, isLoading }: { dueCount: number; upcoming: Array<{ date: string; wordCount: number }>; isLoading: boolean }) {
  const rows = [
    ...(dueCount > 0 ? [{ key: "today", title: "Ready today", subtitle: `${dueCount} ${dueCount === 1 ? "word" : "words"} ready for review`, ready: true }] : []),
    ...upcoming.slice(0, dueCount > 0 ? 2 : 3).map((item) => ({ key: item.date, title: formatDate(item.date), subtitle: `${item.wordCount} ${item.wordCount === 1 ? "word" : "words"} scheduled`, ready: false })),
  ];

  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">Keep words fresh</p><h2 className="mt-1 text-lg font-bold text-foreground">Upcoming reviews</h2></div><Link href="/dashboard/active-recall" className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline">See all<FiArrowRight aria-hidden="true" /></Link></div>
      {isLoading ? <div className="mt-5 h-24 animate-pulse rounded-2xl bg-sage" /> : rows.length ? <ul className="mt-4 divide-y divide-border">{rows.map((row) => <li key={row.key} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div className="flex min-w-0 items-center gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${row.ready ? "bg-primary text-white" : "bg-sage text-primary"}`}>{row.ready ? <FiRefreshCw className="h-4 w-4" /> : <FiCalendar className="h-4 w-4" />}</span><div className="min-w-0"><p className="truncate text-sm font-bold text-foreground">{row.title}</p><p className="truncate text-xs text-muted">{row.subtitle}</p></div></div>{row.ready ? <Link href="/dashboard/active-recall" className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-sage px-3 text-xs font-bold text-primary hover:bg-soft-green">Review</Link> : <span className="inline-flex items-center gap-1 text-xs font-medium text-muted"><FiLock aria-hidden="true" />Soon</span>}</li>)}</ul> : <p className="mt-4 rounded-2xl bg-background p-4 text-sm leading-6 text-muted">No reviews are due right now. We&apos;ll show the next words here when they&apos;re scheduled.</p>}
    </section>
  );
}

function LearningJourney({ lesson, collectionTitle, allComplete, totalLessons }: { lesson: StudentLesson | null; collectionTitle: string | null; allComplete: boolean; totalLessons: number }) {
  const activeStage = lesson?.status === "IN_PROGRESS" ? Math.min(4, Math.max(0, lesson.progressStage ?? 0)) : 0;
  const completed = allComplete;

  return (
    <section className="rounded-3xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">Keep moving forward</p><h2 className="mt-1 text-lg font-bold text-foreground">Your learning journey</h2></div><Link href="/dashboard/lessons" className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">View lessons<FiArrowRight aria-hidden="true" /></Link></div>
      {totalLessons === 0 ? <p className="mt-4 rounded-2xl bg-background p-4 text-sm text-muted">Your lesson pathway will appear here when you join a program.</p> : <><ol aria-label="Current lesson stages" className="mt-5 grid grid-cols-5 gap-1.5 sm:gap-3">{lessonStages.map((stage, index) => { const isPast = completed || (Boolean(lesson) && index < activeStage); const isCurrent = !completed && Boolean(lesson) && index === activeStage; return <li key={stage} aria-current={isCurrent ? "step" : undefined} className="min-w-0 text-center"><div className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold sm:h-9 sm:w-9 ${isPast ? "bg-primary text-white" : isCurrent ? "bg-accent text-foreground" : "bg-background text-muted"}`}>{isPast ? <FiCheck aria-hidden="true" /> : index + 1}</div><p className={`mt-2 truncate text-[0.65rem] font-semibold sm:text-xs ${isCurrent || isPast ? "text-primary" : "text-muted"}`}><span className="sm:hidden">{compactStages[index]}</span><span className="hidden sm:inline">{stage}</span></p></li>; })}</ol><div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted">{completed ? <span>All {totalLessons} lessons complete — excellent work.</span> : lesson ? <span className="min-w-0 truncate">{collectionTitle} · Lesson {lesson.lessonNumber} · {lesson.wordCount} words</span> : <span>Your next lesson is ready.</span>}<span className="shrink-0">{completed ? "100%" : lesson ? `${Math.round((activeStage / (lessonStages.length - 1)) * 100)}% journey` : "Ready to begin"}</span></div></>}
    </section>
  );
}

export default function DashboardPage() {
  const lessonsQuery = useQuery({ queryKey: ["student", "lessons"], queryFn: fetchStudentLessons, staleTime: 30_000 });
  const recallQuery = useQuery({ queryKey: ["student", "active-recall"], queryFn: fetchActiveRecallSession, staleTime: 20_000 });
  const statsQuery = useQuery({ queryKey: ["student", "dashboard-stats"], queryFn: fetchStudentDashboardStats, staleTime: 20_000 });

  const collections = lessonsQuery.data?.collections ?? [];
  const lessons = collections.flatMap((collection) => collection.lessons);
  const completedCount = lessons.filter((lesson) => lesson.isCompleted).length;
  const totalWords = collections.reduce((total, collection) => total + collection.stats.totalWords, 0);
  const completion = lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0;
  const continueLesson = lessonsQuery.data?.continueLesson;
  const dueCount = recallQuery.data?.words.length ?? 0;
  const greetingName = statsQuery.data?.firstName || "there";
  const allComplete = lessons.length > 0 && completedCount === lessons.length;
  return (
    <div className="mx-auto max-w-6xl space-y-5 sm:space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">Your learning space</p><h1 className="mt-1.5 text-[1.8rem] font-bold tracking-tight text-foreground sm:text-3xl">Welcome back, {greetingName} <span aria-hidden="true">✦</span></h1><p className="mt-1 text-sm text-muted sm:mt-2">A little progress each day leads to big results.</p></div>
        <div className="hidden max-w-xs items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm leading-5 text-muted md:flex"><span className="text-primary" aria-hidden="true">❧</span><span>Learn a few more words today.</span></div>
      </header>

      {lessonsQuery.isLoading ? <div className="grid gap-4 lg:grid-cols-[1.8fr_0.9fr]"><div className="h-64 animate-pulse rounded-3xl bg-soft-green" /><div className="h-64 animate-pulse rounded-3xl bg-soft-green" /></div> : lessonsQuery.isError ? <section className="rounded-2xl border border-error/20 bg-card p-5 text-sm text-error" role="alert">Couldn&apos;t load your learning overview. Visit <Link className="font-semibold underline" href="/dashboard/lessons">My Lessons</Link> to try again.</section> : <>
        <div className="grid gap-4 lg:grid-cols-[1.8fr_0.9fr]">
          <ContinueLearning lesson={continueLesson?.lesson ?? null} collectionTitle={continueLesson?.collectionTitle ?? null} />
          <ProgressOverview completion={completion} totalWords={totalWords} streak={statsQuery.data?.currentStreak ?? 0} />
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.35fr_0.85fr]">
          <LearningStats stats={statsQuery.data} completedCount={statsQuery.data?.completedLessonCount ?? completedCount} totalLessons={lessons.length} recallAccuracy={statsQuery.data?.recallAccuracy} />
          <UpcomingReviews dueCount={dueCount} upcoming={recallQuery.data?.upcoming ?? []} isLoading={recallQuery.isLoading} />
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.35fr_0.85fr]">
          <LearningJourney lesson={continueLesson?.lesson ?? null} collectionTitle={continueLesson?.collectionTitle ?? null} allComplete={allComplete} totalLessons={lessons.length} />
          <section className="relative isolate overflow-hidden rounded-3xl bg-soft-orange p-5 sm:p-6"><div aria-hidden="true" className="pointer-events-none absolute -bottom-14 -right-8 -z-10 h-40 w-40 rounded-full border-[18px] border-accent/15" /><span className="text-xl" aria-hidden="true">✦</span><h2 className="mt-2 text-lg font-bold text-foreground">You&apos;re doing great.</h2><p className="mt-1 max-w-md text-sm leading-6 text-muted">Keep your momentum going with a lesson or a short review.</p><Link href={continueLesson ? `/dashboard/lessons/${continueLesson.lesson.id}` : dueCount ? "/dashboard/active-recall" : "/dashboard/lessons"} className="mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-bold text-foreground transition hover:brightness-95">{continueLesson ? "Keep learning" : dueCount ? "Review words" : "Explore lessons"}<FiArrowRight aria-hidden="true" /></Link></section>
        </div>
        {statsQuery.isError && <p role="status" className="text-xs text-muted">Some learning stats are temporarily unavailable.</p>}
      </>}
    </div>
  );
}
