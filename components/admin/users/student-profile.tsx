"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { FiActivity, FiArrowLeft, FiArrowRight, FiBookOpen, FiCalendar, FiCheckCircle, FiClock, FiLayers, FiRefreshCw, FiTarget } from "react-icons/fi";
import { MemoraLoader } from "@/components/ui/memora-loader";
import { fetchAdminStudentProfile } from "@/lib/admin/users";

function dateTime(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value));
}

function dateOnly(value: string) {
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" }).format(new Date(`${value}T12:00:00.000Z`));
}

function timeLabel(seconds: number) {
  if (seconds < 60) return seconds > 0 ? "<1 min" : "0 min";
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;
}

function initials(name: string) {
  return name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "S";
}

function Metric({ label, value, detail, icon: Icon }: { label: string; value: string; detail: string; icon: typeof FiClock }) {
  return <article className="rounded-2xl border border-border bg-card p-3.5 sm:p-4"><div className="flex items-center gap-2 text-xs font-semibold text-muted"><Icon className="h-4 w-4 text-primary" aria-hidden="true" />{label}</div><p className="mt-2 text-xl font-bold leading-tight tabular-nums text-foreground sm:text-2xl">{value}</p><p className="mt-1 text-[0.68rem] text-muted">{detail}</p></article>;
}

function Section({ title, eyebrow, icon: Icon, children }: { title: string; eyebrow?: string; icon: typeof FiBookOpen; children: React.ReactNode }) {
  return <section className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:rounded-3xl sm:p-5"><div className="mb-4 flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary"><Icon className="h-4 w-4" aria-hidden="true" /></span><div className="min-w-0"><h2 className="text-sm font-bold text-foreground sm:text-base">{title}</h2>{eyebrow && <p className="mt-0.5 text-xs text-muted">{eyebrow}</p>}</div></div>{children}</section>;
}

export default function StudentProfile({ userId }: { userId: string }) {
  const query = useQuery({ queryKey: ["admin", "student", userId], queryFn: () => fetchAdminStudentProfile(userId), staleTime: 0, refetchInterval: 30_000, refetchIntervalInBackground: false, refetchOnWindowFocus: true, refetchOnMount: "always" });

  if (query.isPending) return <div className="mx-auto max-w-6xl rounded-3xl border border-border bg-card"><MemoraLoader label="Loading student profile" className="py-24" /></div>;
  if (query.isError) return <section role="alert" className="mx-auto max-w-3xl rounded-3xl border border-error/20 bg-card p-6 text-center"><p className="font-bold text-error">Could not load this student profile.</p><p className="mt-1 text-sm text-muted">{query.error.message}</p><button type="button" onClick={() => query.refetch()} className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white">Try again</button></section>;

  const { user, study, vocabulary, recall, lessons } = query.data;
  const learnedPercent = vocabulary.tracked ? Math.round((vocabulary.learned / vocabulary.tracked) * 100) : 0;
  const maxDailySeconds = Math.max(...study.last14Days.map((day) => day.learningSeconds), 1);
  const session = recall.session;

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-3 sm:space-y-6">
      <Link href="/admin/dashboard/users" className="inline-flex min-h-10 items-center gap-2 rounded-lg pr-2 text-sm font-semibold text-muted transition hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"><FiArrowLeft aria-hidden="true" />All students</Link>

      <header className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-14 w-14 shrink-0 rounded-2xl border border-border object-cover sm:h-16 sm:w-16" />
          ) : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold text-white sm:h-16 sm:w-16">{initials(user.name)}</span>}
          <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Student profile</p><h1 className="mt-0.5 truncate text-xl font-bold tracking-tight text-foreground sm:text-2xl">{user.name}</h1><p className="mt-0.5 truncate text-sm text-muted">{user.email}</p></div>
        </div>
        <div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-xl bg-sage/60 px-3 py-2 text-xs font-semibold text-primary"><span className="h-2 w-2 animate-pulse rounded-full bg-primary" aria-hidden="true" />Live · refreshes every 30 sec</span><span className="flex items-center gap-2 rounded-xl bg-background px-3 py-2 text-xs text-muted"><FiCalendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span>Joined {dateTime(user.createdAt)}</span></span></div>
      </header>

      <section aria-label="Student overview" className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
        <Metric label="Study time" value={timeLabel(study.lifetimeSeconds)} detail={`${timeLabel(study.todaySeconds)} today · lessons & recall`} icon={FiClock} />
        <Metric label="Words learned" value={vocabulary.learned.toLocaleString()} detail={`${vocabulary.tracked.toLocaleString()} words tracked`} icon={FiBookOpen} />
        <Metric label="Recall accuracy" value={recall.accuracy === null ? "—" : `${recall.accuracy}%`} detail={`${recall.correct} correct of ${recall.attempts} answers`} icon={FiTarget} />
        <Metric label="Lessons completed" value={lessons.completed.toLocaleString()} detail={`${lessons.inProgress.length} in progress`} icon={FiCheckCircle} />
      </section>

      <div className="grid gap-3.5 lg:grid-cols-2 lg:gap-4">
        <Section title="Learning now" eyebrow="Current lesson and saved stage" icon={FiBookOpen}>
          {lessons.inProgress.length ? <ul className="space-y-2.5">{lessons.inProgress.map((lesson) => <li key={lesson.id} className="rounded-2xl bg-background p-3.5 sm:p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[0.65rem] font-bold uppercase tracking-wide text-primary">{lesson.collectionTitle} · Lesson {lesson.lessonNumber}</p><h3 className="mt-1 truncate text-sm font-bold text-foreground">{lesson.title}</h3></div><span className="shrink-0 rounded-full bg-soft-orange px-2.5 py-1 text-[0.65rem] font-bold text-foreground">In progress</span></div><div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs"><span className="font-semibold text-primary">{lesson.stage?.label ?? "Stage not recorded"}</span><span className="text-muted">Updated {dateTime(lesson.updatedAt)}</span></div></li>)}</ul> : <p className="rounded-xl bg-background px-4 py-5 text-sm text-muted">No lesson is currently in progress.</p>}
          <div className="mt-3 flex items-center justify-between rounded-xl border border-border px-3.5 py-3 text-xs"><span className="font-semibold text-foreground">Completed lessons</span><span className="font-bold tabular-nums text-primary">{lessons.completed}</span></div>
          <Link href={`/admin/dashboard/users/${user.id}/lesson-results`} className="mt-2 inline-flex min-h-11 w-full items-center justify-between rounded-xl bg-background px-3.5 text-sm font-semibold text-primary transition hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><span>View all lesson results</span><span className="flex items-center gap-2 text-xs text-muted">{lessons.completed} lessons<FiArrowRight aria-hidden="true" /></span></Link>
        </Section>

        <Section title="Vocabulary progress" eyebrow={`${learnedPercent}% of tracked words have been learned`} icon={FiLayers}>
          <div role="progressbar" aria-label="Words learned" aria-valuemin={0} aria-valuemax={vocabulary.tracked || 1} aria-valuenow={vocabulary.learned} className="h-2 overflow-hidden rounded-full bg-soft-green"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${learnedPercent}%` }} /></div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="rounded-xl bg-background p-3"><p className="text-[0.68rem] text-muted">Recalling · boxes 2–4</p><p className="mt-1 text-lg font-bold tabular-nums text-foreground">{vocabulary.recalling}</p></div>
            <div className="rounded-xl bg-background p-3"><p className="text-[0.68rem] text-muted">Mastery · boxes 5–6</p><p className="mt-1 text-lg font-bold tabular-nums text-foreground">{vocabulary.mastery}</p></div>
            <div className="rounded-xl bg-background p-3"><p className="text-[0.68rem] text-muted">Due for recall</p><p className="mt-1 text-lg font-bold tabular-nums text-primary">{vocabulary.dueForRecall}</p></div>
            <div className="rounded-xl bg-background p-3"><p className="text-[0.68rem] text-muted">With past lapses</p><p className="mt-1 text-lg font-bold tabular-nums text-foreground">{vocabulary.withPastLapses}</p></div>
            <div className="rounded-xl bg-background p-3"><p className="text-[0.68rem] text-muted">Not learned · box 0</p><p className="mt-1 text-lg font-bold tabular-nums text-foreground">{Math.max(0, vocabulary.tracked - vocabulary.learned)}</p></div>
            <div className="rounded-xl bg-background p-3"><p className="text-[0.68rem] text-muted">Total tracked</p><p className="mt-1 text-lg font-bold tabular-nums text-foreground">{vocabulary.tracked}</p></div>
          </div>
        </Section>

        <Section title="Active recall" eyebrow="Accuracy and current session state" icon={FiRefreshCw}>
          <div className="flex items-center gap-4 rounded-2xl bg-sage/65 p-4"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-card text-lg font-bold tabular-nums text-primary">{recall.accuracy === null ? "—" : `${recall.accuracy}%`}</span><div className="min-w-0"><p className="text-sm font-bold text-foreground">{recall.accuracy === null ? "No recall answers yet" : "Recall accuracy"}</p><p className="mt-0.5 text-xs text-muted">{recall.correct} correct answers from {recall.attempts} active recall questions</p></div></div>
          <div className="mt-3 rounded-2xl border border-border p-3.5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-muted">Latest session</span><span className={`rounded-full px-2.5 py-1 text-[0.65rem] font-bold ${session?.status === "IN_PROGRESS" ? "bg-soft-orange text-foreground" : session?.status === "COMPLETED" ? "bg-soft-green text-primary" : "bg-background text-muted"}`}>{session?.status?.replaceAll("_", " ") ?? "No session"}</span></div><p className="mt-2 text-sm font-bold text-foreground">{session ? dateOnly(session.dateKey) : "No active recall session recorded"}</p>{session?.stage && <p className="mt-1 text-xs text-muted">Current stage · {session.stage.label}</p>}{session?.completedAt && <p className="mt-1 text-xs text-muted">Finished {dateTime(session.completedAt)}</p>}</div>
          <Link href={`/admin/dashboard/users/${user.id}/recall-results`} className="mt-2 inline-flex min-h-11 w-full items-center justify-between rounded-xl bg-background px-3.5 text-sm font-semibold text-primary transition hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><span>View all recall sessions</span><span className="flex items-center gap-2 text-xs text-muted">history &amp; locked<FiArrowRight aria-hidden="true" /></span></Link>
        </Section>

        <Section title="Study rhythm" eyebrow="Daily learning time · last 14 days" icon={FiActivity}>
          <div className="grid h-36 grid-cols-7 items-end gap-2 sm:h-40 sm:gap-3" aria-label="Daily study time for the last two weeks">
            {study.last14Days.map((day, index) => {
              const height = day.learningSeconds ? Math.max(8, (day.learningSeconds / maxDailySeconds) * 100) : 3;
              const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" }).format(new Date(`${day.dateKey}T12:00:00.000Z`));
              return <div key={day.dateKey} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5" title={`${dateOnly(day.dateKey)} · ${timeLabel(day.learningSeconds)}`}><div className={`w-full max-w-7 rounded-t-md ${index === study.last14Days.length - 1 ? "bg-accent" : day.learningSeconds ? "bg-primary/75" : "bg-soft-green"}`} style={{ height: `${height}%` }} /><span className="text-[0.55rem] font-semibold text-muted sm:text-[0.65rem]">{weekday}</span></div>;
            })}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs"><span className="text-muted">Lifetime recorded study time</span><span className="font-bold tabular-nums text-foreground">{timeLabel(study.lifetimeSeconds)}</span></div>
        </Section>
      </div>

    </div>
  );
}
