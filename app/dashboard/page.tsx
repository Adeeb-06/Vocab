"use client";

import Link from "next/link";
import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { FiArrowRight, FiBookOpen, FiCalendar, FiCheck, FiCheckCircle, FiClock, FiLock, FiRefreshCw, FiTarget } from "react-icons/fi";
import { fetchActiveRecallSession } from "@/lib/student/active-recall";
import { fetchStudentDashboardStats, type StudentDashboardStats } from "@/lib/student/dashboard";
import { fetchStudentLessons, type StudentLesson } from "@/lib/student/lessons";
import RecallGateButton from "@/components/students/lessons/recall-gate-button";

const lessonStages = ["Learning", "Practice", "Synonyms", "Cloze", "Results"];
const compactStages = ["Learn", "Practice", "Synonyms", "Cloze", "Results"];

function minuteLabel(seconds: number) {
  if (seconds <= 0) return "0 min";
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? "<1 min" : `${minutes} min`;
}

function compactMinuteLabel(seconds: number) {
  if (seconds <= 0) return "0m";
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? "<1m" : `${minutes}m`;
}

function dayLabel(dateKey: string) {
  return new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

function formatDate(dateKey: string) {
  return new Intl.DateTimeFormat("en-BD", { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${dateKey}T12:00:00.000Z`));
}

function ContinueLearning({ lesson, collectionTitle }: { lesson: StudentLesson | null; collectionTitle: string | null }) {
  const inProgress = lesson?.status === "IN_PROGRESS";
  const stageIndex = Math.min(4, Math.max(0, lesson?.progressStage ?? 0));
  const href = lesson ? `/dashboard/lessons/${lesson.id}` : "/dashboard/lessons";
  const action = inProgress ? "Continue lesson" : lesson ? "Start lesson" : "Explore lessons";

  return (
    <section aria-label={lesson ? "Your next lesson" : "Your learning journey"} className="relative isolate overflow-hidden rounded-[1.45rem] bg-primary p-4 text-white shadow-sm shadow-primary/15 sm:rounded-3xl sm:p-6 lg:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 -z-10 h-40 w-40 rounded-full border-[18px] border-white/[0.06] sm:h-52 sm:w-52 sm:border-[24px]" />
      <div className="relative flex flex-col gap-4 sm:gap-5">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex min-w-0 items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-[0.68rem] font-bold text-white/90 sm:text-xs">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
            <span className="truncate">{inProgress ? "Pick up where you left off" : lesson ? "Your next step" : "Your learning path"}</span>
          </div>
          {lesson && <span className="shrink-0 text-xs font-semibold tabular-nums text-white/70">{lesson.wordCount} words</span>}
        </div>

        {lesson ? (
          <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent ring-1 ring-white/10 sm:flex sm:h-14 sm:w-14" aria-hidden="true"><FiBookOpen className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white/70">{collectionTitle} <span aria-hidden="true">·</span> Lesson {lesson.lessonNumber}</p>
              <h2 className="mt-1 text-xl font-bold leading-tight tracking-tight text-balance sm:text-2xl">{lesson.title}</h2>
              {lesson.description && <p className="mt-1 line-clamp-2 text-sm leading-5 text-white/75 sm:mt-1.5 sm:leading-6">{lesson.description}</p>}
              {inProgress ? (
                <div className="mt-3 max-w-md sm:mt-4">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{lessonStages[stageIndex]}</span>
                    <span className="tabular-nums text-white/75">Stage {stageIndex + 1} of {lessonStages.length}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5" role="img" aria-label={`${lessonStages[stageIndex]}, stage ${stageIndex + 1} of ${lessonStages.length}`}>
                    {lessonStages.map((stage, index) => <span key={stage} className={`h-1.5 rounded-full ${index <= stageIndex ? "bg-accent" : "bg-white/20"}`} />)}
                  </div>
                </div>
              ) : <p className="mt-2 text-xs font-medium text-white/75">A focused set of words to grow your English.</p>}
            </div>
          </div>
        ) : (
          <div className="max-w-xl">
            <h2 className="text-xl font-bold leading-tight tracking-tight text-balance sm:text-2xl">Build your vocabulary one lesson at a time.</h2>
            <p className="mt-1.5 text-sm leading-5 text-white/75 sm:leading-6">Your published programs and next steps are waiting in My Lessons.</p>
          </div>
        )}

        {lesson ? <RecallGateButton href={href} blocked={lesson.requiresRecall} backlogDays={lesson.recallBacklogDays} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-card px-4 text-sm font-bold text-primary transition hover:bg-soft-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-12 sm:w-fit sm:min-w-48">
          {action}<FiArrowRight className="h-4 w-4 text-accent" aria-hidden="true" />
        </RecallGateButton> : <Link href={href} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-card px-4 text-sm font-bold text-primary transition hover:bg-soft-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:min-h-12 sm:w-fit sm:min-w-48">{action}<FiArrowRight className="h-4 w-4 text-accent" aria-hidden="true" /></Link>}
      </div>
    </section>
  );
}

function ProgressOverview({ completion, completedLessons, totalLessons, totalWords, streak }: { completion: number; completedLessons: number; totalLessons: number; totalWords: number; streak: number }) {
  return (
    <section aria-label="Learning overview" className="grid grid-cols-[auto_1fr] items-center gap-3.5 rounded-[1.35rem] border border-border bg-sage/70 p-3.5 sm:gap-5 sm:rounded-3xl sm:p-5 lg:grid-cols-1 lg:justify-items-center">
      <div role="img" aria-label={`${completion}% of lessons complete`} className="flex h-[4.6rem] w-[4.6rem] items-center justify-center rounded-full sm:h-24 sm:w-24" style={{ background: `conic-gradient(var(--primary) ${completion}%, var(--soft-green) ${completion}% 100%)` }}>
        <div className="flex h-[3.95rem] w-[3.95rem] flex-col items-center justify-center rounded-full bg-card sm:h-[5.2rem] sm:w-[5.2rem]">
          <span className="text-lg font-bold tabular-nums leading-none text-primary sm:text-2xl">{completion}%</span>
          <span className="mt-1 text-[0.58rem] font-semibold text-muted sm:text-[0.65rem]">complete</span>
        </div>
      </div>
      <div className="grid min-w-0 grid-cols-2 gap-x-2 gap-y-2.5 sm:gap-x-5 sm:gap-y-3 lg:w-full lg:grid-cols-3 lg:gap-x-2">
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold text-muted sm:text-xs">Lessons</p>
          <p className="mt-0.5 truncate text-sm font-bold tabular-nums text-foreground sm:text-lg">{completedLessons}<span className="font-medium text-muted"> / {totalLessons}</span></p>
        </div>
        <div className="min-w-0">
          <p className="text-[0.62rem] font-semibold text-muted sm:text-xs">Curriculum</p>
          <p className="mt-0.5 truncate text-sm font-bold tabular-nums text-foreground sm:text-lg">{totalWords.toLocaleString()}<span className="ml-1 text-xs font-medium text-muted">words</span></p>
        </div>
        <div className="col-span-2 flex items-center gap-1.5 text-xs font-semibold text-primary sm:col-span-1 sm:mt-0.5 sm:text-sm">
          <span aria-hidden="true" className="text-accent">✦</span>{streak} {streak === 1 ? "day" : "days"} learning streak
        </div>
      </div>
    </section>
  );
}

function MetricCard({ label, value, detail, icon: Icon, highlight = false }: { label: string; value: string; detail: string; icon: typeof FiCheckCircle; highlight?: boolean }) {
  return (
    <article className={`min-w-0 rounded-2xl p-3 sm:p-4 ${highlight ? "bg-sage" : "bg-background"}`}>
      <div className="flex items-center gap-1.5 sm:gap-2"><Icon className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span className="truncate text-[0.68rem] font-semibold text-muted sm:text-xs">{label}</span></div>
      <p className="mt-2 text-lg font-bold leading-none tabular-nums text-foreground sm:mt-3 sm:text-2xl">{value}</p>
      <p className="mt-1 truncate text-[0.62rem] leading-4 text-muted sm:text-[0.68rem]">{detail}</p>
    </article>
  );
}

function LearningStats({ stats, completedCount, totalLessons, recallAccuracy }: { stats: StudentDashboardStats | undefined; completedCount: number; totalLessons: number; recallAccuracy: number | null | undefined }) {
  const activity = stats?.weeklyActivity ?? [];
  const maxSeconds = Math.max(...activity.map((day) => day.learningSeconds), 0);
  const daysActive = stats?.daysActive ?? 0;

  return (
    <section className="rounded-[1.35rem] border border-border bg-card p-3.5 shadow-sm sm:rounded-3xl sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-primary sm:text-xs">Your rhythm</p><h2 className="mt-0.5 text-base font-bold text-foreground sm:mt-1 sm:text-lg">Learning stats</h2></div>
        <span className="shrink-0 rounded-full bg-background px-2.5 py-1 text-[0.62rem] font-semibold text-muted sm:text-xs">Last 7 days</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3 lg:grid-cols-2">
        <MetricCard label="Today’s study" value={minuteLabel((stats?.todayLearningMinutes ?? 0) * 60)} detail="Lessons & active recall" icon={FiClock} highlight />
        <MetricCard label="Lessons done" value={String(completedCount)} detail={`of ${totalLessons} lessons`} icon={FiCheckCircle} />
        <MetricCard label="Recall accuracy" value={recallAccuracy === null || recallAccuracy === undefined ? "—" : `${recallAccuracy}%`} detail={recallAccuracy === null || recallAccuracy === undefined ? "No results yet" : "Active Recall answers"} icon={FiTarget} />
        <MetricCard label="Days active" value={String(daysActive)} detail="In the last 30 days" icon={FiCalendar} />
      </div>
      <div className="mt-4 border-t border-border pt-3 sm:mt-5 sm:pt-4">
        <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-bold text-foreground sm:text-sm">Study time</h3><span className="text-[0.62rem] text-muted sm:text-xs">Minutes each day</span></div>
        <div aria-label="Study time by day for the last seven days" className="grid h-28 grid-cols-7 items-end gap-2 px-1 sm:h-36 sm:gap-3">
          {activity.map((day, index) => {
            const height = day.learningSeconds > 0 ? Math.max(8, (day.learningSeconds / (maxSeconds || 1)) * 66) : 4;
            const isToday = index === activity.length - 1;
            return <div key={day.dateKey} className="flex h-full min-w-0 flex-col items-center justify-end gap-1" title={`${dayLabel(day.dateKey)}: ${minuteLabel(day.learningSeconds)}`}>
              <span className={`min-h-3 text-[0.55rem] font-semibold leading-none tabular-nums sm:text-[0.65rem] ${day.learningSeconds > 0 ? "text-foreground" : "text-muted"}`}>{compactMinuteLabel(day.learningSeconds)}</span>
              <div className={`w-full max-w-8 shrink-0 rounded-t-md transition-[height] ${day.learningSeconds > 0 ? isToday ? "bg-accent" : "bg-primary/75" : "bg-soft-green/55"}`} style={{ height: `${height}%` }} />
              <span className={`text-[0.62rem] font-semibold sm:text-xs ${isToday ? "text-primary" : "text-muted"}`}>{dayLabel(day.dateKey)}</span>
            </div>;
          })}
        </div>
        {!activity.length && <p className="mt-2 text-center text-xs text-muted">Your study time will appear here as you learn.</p>}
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
    <section className="rounded-[1.35rem] border border-border bg-card p-3.5 shadow-sm sm:rounded-3xl sm:p-5">
      <div className="flex items-center justify-between gap-3"><div><p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-primary sm:text-xs">Keep words fresh</p><h2 className="mt-0.5 text-base font-bold text-foreground sm:mt-1 sm:text-lg">Upcoming reviews</h2></div><Link href="/dashboard/active-recall" className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary">See all<FiArrowRight aria-hidden="true" /></Link></div>
      {isLoading ? <div className="mt-4 h-24 animate-pulse rounded-2xl bg-sage" /> : rows.length ? <ul className="mt-2 divide-y divide-border">{rows.map((row) => <li key={row.key} className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0 sm:py-3"><div className="flex min-w-0 items-center gap-2.5 sm:gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${row.ready ? "bg-primary text-white" : "bg-sage text-primary"}`}>{row.ready ? <FiRefreshCw className="h-4 w-4" /> : <FiCalendar className="h-4 w-4" />}</span><div className="min-w-0"><p className="truncate text-sm font-bold text-foreground">{row.title}</p><p className="truncate text-xs text-muted">{row.subtitle}</p></div></div>{row.ready ? <Link href="/dashboard/active-recall" className="inline-flex min-h-10 shrink-0 items-center rounded-full bg-sage px-3 text-xs font-bold text-primary hover:bg-soft-green">Review</Link> : <span className="inline-flex items-center gap-1 text-xs font-medium text-muted"><FiLock aria-hidden="true" />Soon</span>}</li>)}</ul> : <p className="mt-3 rounded-xl bg-background p-3 text-sm leading-5 text-muted sm:p-4 sm:leading-6">No reviews due right now. Your next scheduled words will show up here.</p>}
    </section>
  );
}

function LearningJourney({ lesson, collectionTitle, allComplete, totalLessons }: { lesson: StudentLesson | null; collectionTitle: string | null; allComplete: boolean; totalLessons: number }) {
  const activeStage = lesson?.status === "IN_PROGRESS" ? Math.min(4, Math.max(0, lesson.progressStage ?? 0)) : 0;

  return (
    <section className="rounded-[1.35rem] border border-border bg-card p-3.5 shadow-sm sm:rounded-3xl sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-primary sm:text-xs">One step at a time</p><h2 className="mt-0.5 text-base font-bold text-foreground sm:mt-1 sm:text-lg">Lesson stages</h2></div><Link href="/dashboard/lessons" className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-sage focus-visible:outline-2 focus-visible:outline-primary">My lessons<FiArrowRight aria-hidden="true" /></Link></div>
      {totalLessons === 0 ? <p className="mt-3 rounded-xl bg-background p-3 text-sm text-muted sm:mt-4 sm:p-4">Your lesson path will appear here when published lessons are available.</p> : <>
        <ol aria-label="Current lesson stages" className="mt-4 grid grid-cols-5 gap-1 sm:mt-5 sm:gap-3">
          {lessonStages.map((stage, index) => {
            const isPast = allComplete || (Boolean(lesson) && index < activeStage);
            const isCurrent = !allComplete && Boolean(lesson) && index === activeStage;
            return <li key={stage} aria-current={isCurrent ? "step" : undefined} className="min-w-0 text-center"><div className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-[0.68rem] font-bold sm:h-9 sm:w-9 sm:text-xs ${isPast ? "bg-primary text-white" : isCurrent ? "bg-accent text-foreground" : "bg-background text-muted"}`}>{isPast ? <FiCheck aria-hidden="true" /> : index + 1}</div><p className={`mt-1.5 truncate text-[0.58rem] font-semibold sm:mt-2 sm:text-xs ${isCurrent || isPast ? "text-primary" : "text-muted"}`}><span className="sm:hidden">{compactStages[index]}</span><span className="hidden sm:inline">{stage}</span></p></li>;
          })}
        </ol>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[0.68rem] text-muted sm:mt-4 sm:pt-3 sm:text-xs">
          {allComplete ? <span>All {totalLessons} lessons complete. Excellent work.</span> : lesson ? <span className="min-w-0 truncate">{collectionTitle} · Lesson {lesson.lessonNumber} · {lesson.wordCount} words</span> : <span>Your next lesson is ready when you are.</span>}
          <span className="shrink-0 font-semibold tabular-nums">{allComplete ? "100%" : lesson ? `${Math.round((activeStage / (lessonStages.length - 1)) * 100)}%` : "Ready"}</span>
        </div>
      </>}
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
    <div className="mx-auto max-w-6xl space-y-4 pb-2 sm:space-y-6 lg:space-y-7">
      <header className="flex items-start justify-between gap-3 pr-12 md:items-end md:pr-0">
        <div className="min-w-0 flex-1">
          <div className="mb-5 flex h-9 items-center justify-between gap-2 md:hidden">
            <Image src="/logo-kairos-trimmed.png" alt="KAIROS" width={853} height={207} priority sizes="(max-width: 360px) 120px, 144px" className="h-auto w-[var(--dashboard-logo-width)] max-w-[50%] shrink-0 object-contain object-left" />
            <span className="inline-flex min-h-7 shrink-0 items-center gap-1 rounded-full border border-accent/30 bg-soft-orange px-2 text-[0.65rem] font-semibold text-foreground">
              <span aria-hidden="true" className="text-accent">🔥</span>
              {statsQuery.data?.currentStreak ? `${statsQuery.data.currentStreak} day streak` : "Start a streak"}
            </span>
          </div>
          <p className="hidden text-[0.62rem] font-bold uppercase tracking-[0.15em] text-primary sm:text-xs md:block">Your learning space</p>
          <h1 className="mt-1 text-[1.8rem] font-bold leading-[1.12] tracking-tight text-foreground sm:mt-1.5 sm:text-3xl">Welcome back, {greetingName}<span className="ml-1 text-accent" aria-hidden="true">✦</span></h1>
          <div className="mt-1 flex items-center justify-between gap-2 sm:mt-2 md:hidden">
            <p className="min-w-0 text-sm leading-snug text-muted">Ready for your next lesson?</p>
            <span className="shrink-0 rounded-full border border-border bg-card px-2 py-1 text-[0.62rem] font-semibold tabular-nums text-muted">{lessons.length} lessons</span>
          </div>
          <p className="mt-1 hidden text-xs text-muted sm:mt-2 sm:text-sm md:block">A little progress each day leads to big results.</p>
        </div>
        <span className="mb-0.5 hidden shrink-0 rounded-full border border-border bg-card px-2.5 py-1.5 text-[0.65rem] font-semibold tabular-nums text-muted sm:px-3.5 sm:text-xs md:inline-flex">{lessons.length} lessons</span>
      </header>

      {lessonsQuery.isLoading ? <div className="space-y-3"><div className="h-48 animate-pulse rounded-3xl bg-soft-green sm:h-56" /><div className="h-28 animate-pulse rounded-3xl bg-soft-green" /><div className="h-72 animate-pulse rounded-3xl bg-soft-green" /></div> : lessonsQuery.isError ? <section className="rounded-2xl border border-error/20 bg-card p-5 text-sm text-error" role="alert">Couldn&apos;t load your learning overview. Visit <Link className="font-semibold underline" href="/dashboard/lessons">My Lessons</Link> to try again.</section> : <>
        <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)] lg:items-stretch lg:gap-4">
          <ContinueLearning lesson={continueLesson?.lesson ?? null} collectionTitle={continueLesson?.collectionTitle ?? null} />
          <ProgressOverview completion={completion} completedLessons={completedCount} totalLessons={lessons.length} totalWords={totalWords} streak={statsQuery.data?.currentStreak ?? 0} />
        </div>

        <div className="grid gap-3.5 lg:grid-cols-[1.35fr_0.85fr] lg:gap-4">
          <LearningStats stats={statsQuery.data} completedCount={statsQuery.data?.completedLessonCount ?? completedCount} totalLessons={lessons.length} recallAccuracy={statsQuery.data?.recallAccuracy} />
          <UpcomingReviews dueCount={dueCount} upcoming={recallQuery.data?.upcoming ?? []} isLoading={recallQuery.isLoading} />
        </div>

        <LearningJourney lesson={continueLesson?.lesson ?? null} collectionTitle={continueLesson?.collectionTitle ?? null} allComplete={allComplete} totalLessons={lessons.length} />
        {statsQuery.isError && <p role="status" className="text-xs text-muted">Some learning stats are temporarily unavailable.</p>}
      </>}
    </div>
  );
}
