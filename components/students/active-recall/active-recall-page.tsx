"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiArrowRight, FiBookOpen, FiCalendar, FiCheck, FiCheckCircle, FiLayers, FiLock, FiRefreshCw, FiTarget } from "react-icons/fi";
import LearningStage from "@/components/students/lessons/stages/learning-stage";
import ClozeStage from "@/components/students/lessons/stages/cloze-stage";
import { useLearningTimeTracker } from "@/hooks/students/use-learning-time-tracker";
import {
  createActiveRecallState,
  fetchActiveRecallSession,
  saveActiveRecallState,
  startActiveRecallSession,
  submitActiveRecall,
  type ActiveRecallState,
} from "@/lib/student/active-recall";

function formatDate(date?: string) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Today";
  const value = new Date(date + "T06:00:00.000Z");
  if (Number.isNaN(value.getTime())) return "Today";
  return new Intl.DateTimeFormat("en-BD", { dateStyle: "full", timeZone: "Asia/Dhaka" }).format(value);
}

function UpcomingSessions({ sessions }: { sessions: Array<{ date: string; wordCount: number }> }) {
  if (!sessions.length) return null;

  return (
    <section aria-labelledby="upcoming-active-recall-heading" className="space-y-3">
      <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Your review rhythm</p><h2 id="upcoming-active-recall-heading" className="mt-1 text-lg font-bold text-foreground">Coming up</h2></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sessions.map(({ date, wordCount }) => <article key={date} className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sage text-primary"><FiCalendar aria-hidden="true" /></span><span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-muted"><FiLock className="h-3 w-3" aria-hidden="true" /> Scheduled</span></div><p className="mt-4 text-sm font-bold text-foreground">{formatDate(date)}</p><p className="mt-1 text-sm text-muted">{wordCount} {wordCount === 1 ? "word" : "words"} ready to review</p></article>)}
      </div>
    </section>
  );
}

function PageHeading({ today, wordCount }: { today: string; wordCount?: number }) {
  return (
    <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div><p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">Memora · Daily rhythm</p><h1 className="mt-1.5 text-[1.7rem] font-bold tracking-tight text-foreground sm:mt-2 sm:text-3xl">Today&apos;s Active Recall</h1><p className="mt-1 text-sm text-muted sm:mt-1.5">A little review today helps words stay with you.</p></div>
      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto"><span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted sm:text-sm"><FiCalendar className="h-4 w-4 text-primary" aria-hidden="true" />{formatDate(today)}</span>{wordCount !== undefined && wordCount > 0 && <span className="rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-primary">{wordCount} {wordCount === 1 ? "word" : "words"}</span>}</div>
    </header>
  );
}

export default function ActiveRecallPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({ queryKey: ["student", "active-recall"], queryFn: fetchActiveRecallSession, staleTime: 20_000 });
  const [isOpen, setIsOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [finished, setFinished] = useState<{ correct: number; total: number } | null>(null);
  const [local, setLocal] = useState<{ sessionId: string; state: ActiveRecallState } | null>(null);
  const stateRef = useRef<{ sessionId: string; state: ActiveRecallState } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());

  const session = data?.session;
  const words = data?.words ?? [];
  const upcoming = data?.upcoming ?? [];
  const initial = useMemo(() => session?.state ?? createActiveRecallState(), [session?.state]);
  const state = local && local.sessionId === session?.id ? local.state : initial;
  const clozeCount = words.reduce((total, word) => total + word.clozes.length, 0);

  useLearningTimeTracker(isOpen && Boolean(session));

  const enqueueSave = useCallback((sessionId: string, next: ActiveRecallState) => {
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(() => saveActiveRecallState(sessionId, next))
      .then(() => setSaveError(""))
      .catch((reason: unknown) => setSaveError(reason instanceof Error ? reason.message : "Could not save your place."));
  }, []);

  const updateState = useCallback((patch: Partial<ActiveRecallState>) => {
    if (!session) return;
    const base = stateRef.current?.sessionId === session.id ? stateRef.current.state : state;
    const next = { ...base, ...patch };
    stateRef.current = { sessionId: session.id, state: next };
    setLocal({ sessionId: session.id, state: next });
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      enqueueSave(session.id, next);
    }, 250);
  }, [enqueueSave, session, state]);

  const flushSave = useCallback(async () => {
    if (saveTimer.current && stateRef.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      enqueueSave(stateRef.current.sessionId, stateRef.current.state);
    }
    await saveQueue.current;
  }, [enqueueSave]);

  useEffect(() => {
    const saveWhenLeaving = () => {
      const pending = stateRef.current;
      if (!pending || !saveTimer.current) return;
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
      void fetch("/api/student/active-recall", {
        method: "PATCH",
        credentials: "include",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: pending.sessionId, state: pending.state }),
      });
    };
    window.addEventListener("pagehide", saveWhenLeaving);
    return () => {
      window.removeEventListener("pagehide", saveWhenLeaving);
      saveWhenLeaving();
    };
  }, []);

  async function beginSession() {
    if (!session || isStarting) return;
    setIsStarting(true);
    setSaveError("");
    try {
      if (session.status === "NOT_STARTED") {
        const fresh = createActiveRecallState();
        await startActiveRecallSession(session.id);
        stateRef.current = { sessionId: session.id, state: fresh };
        setLocal({ sessionId: session.id, state: fresh });
      }
      setIsOpen(true);
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : "Could not start today’s session.");
    } finally {
      setIsStarting(false);
    }
  }

  async function exitSession() {
    await flushSave();
    setIsOpen(false);
  }

  async function submit(answers: Parameters<typeof submitActiveRecall>[1]) {
    if (!session) throw new Error("This active recall session is no longer available.");
    setSubmitError("");
    await flushSave();
    try {
      const result = await submitActiveRecall(session.id, answers);
      setFinished({ correct: result.correctCount, total: result.totalCount });
      return result;
    } catch (reason) {
      setSubmitError(reason instanceof Error ? reason.message : "Could not submit today’s session.");
      throw reason;
    }
  }

  if (isLoading) {
    return <div className="mx-auto max-w-4xl animate-pulse space-y-5" aria-label="Loading active recall"><div className="h-16 rounded-2xl bg-soft-green" /><div className="h-52 rounded-3xl bg-soft-green" /><div className="h-28 rounded-2xl bg-soft-green" /></div>;
  }

  if (isError) {
    return <section className="mx-auto max-w-3xl rounded-3xl border border-error/20 bg-card p-6 text-center sm:p-9" role="alert"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-orange text-error"><FiAlertCircle className="h-6 w-6" /></span><h1 className="mt-4 text-xl font-bold text-foreground">Couldn&apos;t load active recall</h1><p className="mt-2 text-sm leading-6 text-muted">{error instanceof Error ? error.message : "Please try again."}</p><button onClick={() => refetch()} disabled={isFetching} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-60"><FiRefreshCw className={isFetching ? "animate-spin" : ""} aria-hidden="true" />Try again</button></section>;
  }

  if (!data || !session) return null;

  if (session.status === "COMPLETED" && !isOpen) {
    const score = finished && finished.total ? Math.round((finished.correct / finished.total) * 100) : null;
    return <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8"><PageHeading today={data.today} /><section className="relative isolate overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-sage via-background to-soft-green/75 p-6 text-center sm:p-10"><div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 -z-10 h-52 w-52 rounded-full bg-card/50 blur-2xl" /><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-primary shadow-sm"><FiCheckCircle size={28} /></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-primary">Today&apos;s review, done</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Session complete</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">{finished ? `You answered ${finished.correct} of ${finished.total} cloze questions correctly.` : "You’ve completed today’s active recall. Your reviewed words are back in their learning schedule."}</p><p className="mt-2 text-sm text-muted">Your next review will be ready when more words are due.</p>{finished && score !== null && <div className="mx-auto mt-5 inline-flex items-center gap-3 rounded-2xl border border-card bg-card/80 px-5 py-3"><span className="text-2xl font-bold tabular-nums text-primary">{score}%</span><span className="text-left text-xs font-semibold text-muted">Cloze accuracy<br />{finished.correct} correct of {finished.total}</span></div>}</section><UpcomingSessions sessions={upcoming} /></div>;
  }

  const pageHeading = <PageHeading today={data.today} wordCount={isOpen ? undefined : words.length} />;
  const isOverdue = session.dateKey < data.today;
  const remainingDays = data.reviewDays.filter((date) => date !== session.dateKey);

  if (!words.length) {
    return <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">{pageHeading}<section className="rounded-3xl border border-border bg-card p-6 text-center sm:p-10"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage text-primary"><FiBookOpen size={26} /></span><p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-primary">A quiet day for review</p><h2 className="mt-2 text-xl font-bold text-foreground sm:text-2xl">No words due today</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">Your next review session will appear here when words are ready. You can keep learning in your lessons in the meantime.</p>{data.unavailableWordCount > 0 && <p className="mx-auto mt-4 max-w-xl rounded-xl bg-soft-orange/55 px-4 py-3 text-sm leading-6 text-foreground">{data.unavailableWordCount} scheduled {data.unavailableWordCount === 1 ? "word is" : "words are"} waiting for the verified Cloze questions needed for review.</p>}</section><UpcomingSessions sessions={upcoming} /></div>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-7">
      {pageHeading}

      {!isOpen ? <>
        <section className="relative isolate overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-sage via-background to-soft-green/75 p-5 sm:p-7">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 -z-10 h-48 w-48 rounded-full bg-card/50 blur-2xl sm:h-60 sm:w-60" />
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
            <div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{isOverdue ? "Missed review · oldest first" : "Today's review"}</p><h2 className="mt-2 text-xl font-bold tracking-tight text-foreground sm:text-2xl">{session.status === "IN_PROGRESS" ? "Pick up where you left off" : isOverdue ? "Catch up on a missed review" : "Your words are ready when you are"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{isOverdue ? `This review was due ${formatDate(session.dateKey)}. Finish it first, then continue to your next scheduled review.` : "Start with a quick word-card review, then check what you remember with short Cloze questions. Your place saves automatically."}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-foreground sm:gap-3 sm:text-sm"><span className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1.5"><FiBookOpen className="h-4 w-4 text-primary" aria-hidden="true" />{words.length} {words.length === 1 ? "word" : "words"}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1.5"><FiTarget className="h-4 w-4 text-primary" aria-hidden="true" />{clozeCount} {clozeCount === 1 ? "question" : "questions"}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-card/80 px-3 py-1.5"><FiLayers className="h-4 w-4 text-primary" aria-hidden="true" />2 stages</span></div>
            </div>
            <button onClick={beginSession} disabled={isStarting} className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-sm shadow-primary/15 transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60 sm:min-h-14 sm:w-auto sm:min-w-52">{isStarting ? "Opening session…" : session.status === "IN_PROGRESS" ? "Continue session" : isOverdue ? "Start missed review" : "Start today’s session"}<FiArrowRight aria-hidden="true" /></button>
          </div>
          {saveError && <p role="alert" className="mt-4 rounded-xl bg-soft-orange/55 px-4 py-3 text-sm text-error">{saveError}</p>}
          {data.unavailableWordCount > 0 && <p className="mt-4 text-sm leading-6 text-muted">{data.unavailableWordCount} additional scheduled {data.unavailableWordCount === 1 ? "word is" : "words are"} waiting for verified Cloze questions.</p>}
        </section>
        {isOverdue && remainingDays.length > 0 && <section className="rounded-2xl border border-border bg-card p-4 sm:p-5"><h2 className="text-sm font-bold text-foreground">After this review</h2><p className="mt-1 text-sm text-muted">{remainingDays.map((date) => date === data.today ? "Today’s review" : formatDate(date)).join(" · ")}</p></section>}
        <UpcomingSessions sessions={upcoming} />
      </> : <>
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">Today&apos;s review · step {state.stage + 1} of 2</p><ol aria-label="Session stages" className="mt-2 grid max-w-xl grid-cols-2 gap-2"><li aria-current={state.stage === 0 ? "step" : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-semibold sm:text-sm ${state.stage === 0 ? "bg-sage text-primary" : "bg-background text-muted"}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${state.stage === 0 ? "bg-primary text-white" : "bg-soft-green text-primary"}`}>{state.stage > 0 ? <FiCheck className="h-3.5 w-3.5" /> : "1"}</span><span>Word cards</span></li><li aria-current={state.stage === 1 ? "step" : undefined} className={`flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-semibold sm:text-sm ${state.stage === 1 ? "bg-sage text-primary" : "bg-background text-muted"}`}><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${state.stage === 1 ? "bg-primary text-white" : "bg-soft-green text-primary"}`}>2</span><span>Cloze review</span></li></ol><p className="mt-2 text-xs text-muted">{words.length} {words.length === 1 ? "word" : "words"} in today&apos;s session</p></div><button type="button" onClick={exitSession} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-muted transition hover:bg-background hover:text-foreground sm:min-h-11">Save &amp; exit</button></div>
        </section>
        <div className="mx-auto w-full max-w-3xl">
          {state.stage === 0 ? <LearningStage words={words} initialIndex={state.learningIndex} onProgress={(learningIndex) => updateState({ learningIndex })} onComplete={() => updateState({ stage: 1, clozeIndex: 0, clozeAnswers: [], clozeAnswer: "", clozeResult: null })} /> : <ClozeStage shuffleKey={session.id} words={words} submitAnswers={submit} initialState={state} onProgress={(patch) => updateState(patch as Partial<ActiveRecallState>)} showRestartButton={false} showQuestionProgress stageLabel="STAGE 2 · ACTIVE RECALL" heading="Recall the words" instructions="Complete today’s Cloze questions. Your answers are checked together at the end." summaryTitle="ACTIVE RECALL COMPLETE" continueLabel="Finish today’s session" onComplete={async (correct, total) => { setFinished({ correct, total }); await queryClient.invalidateQueries({ queryKey: ["student", "active-recall"] }); setIsOpen(false); }} />}
          {saveError && <p role="alert" className="mt-4 rounded-xl bg-soft-orange/55 px-4 py-3 text-sm text-error">Your place could not be saved: {saveError}</p>}
          {submitError && <p role="alert" className="mt-4 rounded-xl bg-soft-orange/55 px-4 py-3 text-sm text-error">{submitError}</p>}
        </div>
      </>}
    </div>
  );
}
