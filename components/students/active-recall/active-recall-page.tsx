"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiArrowRight, FiBookOpen, FiCalendar, FiCheckCircle, FiLock, FiRefreshCw } from "react-icons/fi";
import LearningStage from "@/components/students/lessons/stages/learning-stage";
import ClozeStage from "@/components/students/lessons/stages/cloze-stage";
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
  return new Intl.DateTimeFormat("en-BD", {
    dateStyle: "full",
    timeZone: "Asia/Dhaka",
  }).format(value);
}

function UpcomingSessions({ sessions }: { sessions: Array<{ date: string; wordCount: number }> }) {
  if (!sessions.length) return null;

  return (
    <section className="space-y-3" aria-labelledby="upcoming-active-recall-heading">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-violet-700">Coming up</p>
        <h2 id="upcoming-active-recall-heading" className="mt-1 text-xl font-bold text-zinc-900">Future sessions</h2>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {sessions.map(({ date, wordCount }) => (
          <article key={date} className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5 text-zinc-500">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 font-semibold text-zinc-700"><FiCalendar aria-hidden="true" /> Active Recall Session</div>
              <FiLock aria-label="Locked" className="mt-0.5 shrink-0" />
            </div>
            <p className="mt-3 text-sm">Unlocks {formatDate(date)}</p>
            <p className="mt-1 text-xs">{wordCount} {wordCount === 1 ? "word" : "words"} scheduled</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function ActiveRecallPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["student", "active-recall"],
    queryFn: fetchActiveRecallSession,
    staleTime: 20_000,
  });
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

  const enqueueSave = useCallback((sessionId: string, next: ActiveRecallState) => {
    saveQueue.current = saveQueue.current
      .catch(() => undefined)
      .then(() => saveActiveRecallState(sessionId, next))
      .then(() => setSaveError(""))
      .catch((reason: unknown) => {
        setSaveError(reason instanceof Error ? reason.message : "Could not save your place.");
      });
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
    return <div className="mx-auto max-w-3xl animate-pulse space-y-5"><div className="h-44 rounded-3xl bg-zinc-200" /><div className="h-72 rounded-3xl bg-zinc-200" /></div>;
  }

  if (isError) {
    return <div className="rounded-2xl border border-red-100 bg-red-50 p-8 text-center"><FiAlertCircle className="mx-auto text-3xl text-red-500" /><h1 className="mt-3 font-semibold text-zinc-900">Couldn’t load active recall</h1><p className="mt-2 text-sm text-zinc-600">{error instanceof Error ? error.message : "Please try again."}</p><button onClick={() => refetch()} disabled={isFetching} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"><FiRefreshCw className={isFetching ? "animate-spin" : ""} /> Try again</button></div>;
  }

  if (!data) return null;

  if (session?.status === "COMPLETED" && !isOpen) {
    const resultText = finished
      ? "You answered " + finished.correct + " of " + finished.total + " cloze questions correctly."
      : "You’ve completed today’s active recall.";
    return <div className="mx-auto max-w-3xl space-y-8"><section className="rounded-3xl border border-emerald-100 bg-white p-8 text-center sm:p-10"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><FiCheckCircle size={28} /></div><p className="mt-5 text-sm font-semibold text-emerald-700">TODAY’S ACTIVE RECALL</p><h1 className="mt-2 text-3xl font-bold text-zinc-900">Session complete</h1><p className="mt-2 text-zinc-600">{resultText}</p><p className="mt-2 text-sm text-zinc-500">Your next session will be ready when the next words are scheduled.</p></section><UpcomingSessions sessions={upcoming} /></div>;
  }

  if (!words.length) {
    return <div className="space-y-6"><section className="rounded-3xl bg-zinc-900 p-6 text-white sm:p-8"><p className="text-sm font-medium text-violet-300">DAILY LEARNING SESSION</p><h1 className="mt-2 text-3xl font-bold">Today’s Active Recall</h1><p className="mt-2 text-sm text-zinc-300">{formatDate(data.today)}</p></section><section className="rounded-3xl border border-zinc-200 bg-white p-8 text-center"><FiBookOpen className="mx-auto text-3xl text-zinc-300" /><h2 className="mt-3 text-xl font-bold text-zinc-900">No active recall words today</h2><p className="mt-2 text-sm text-zinc-500">Your scheduled review lesson will appear here when words are ready.</p>{data.unavailableWordCount > 0 && <p className="mt-4 text-sm text-amber-700">Some scheduled words are waiting for two verified cloze questions.</p>}</section><UpcomingSessions sessions={upcoming} /></div>;
  }

  return (
    <div className="space-y-7">
      <section className="rounded-3xl bg-zinc-900 p-6 text-white sm:p-8">
        <p className="text-sm font-medium text-violet-300">DAILY LEARNING SESSION</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Today’s Active Recall</h1>
        <p className="mt-2 text-sm text-zinc-300">{formatDate(data.today)} · {words.length} words</p>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300">Review the word cards first, then complete the cloze questions. Your place is saved automatically.</p>
      </section>

      {!isOpen ? (
        <>
        <section className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center"><div><h2 className="text-xl font-bold text-zinc-900">{session?.status === "IN_PROGRESS" ? "Continue your session" : "Your review lesson is ready"}</h2><p className="mt-1 text-sm text-zinc-500">The session begins with the word cards and finishes with the cloze assessment.</p></div><button onClick={beginSession} disabled={isStarting} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60">{isStarting ? "Opening session…" : session?.status === "IN_PROGRESS" ? "Continue session" : "Start today’s session"} <FiArrowRight /></button></div>
          {saveError && <p role="alert" className="mt-4 text-sm text-red-600">{saveError}</p>}
          {data.unavailableWordCount > 0 && <p className="mt-4 text-sm text-amber-700">{data.unavailableWordCount} scheduled {data.unavailableWordCount === 1 ? "word is" : "words are"} missing the questions needed for review.</p>}
        </section>
        <UpcomingSessions sessions={upcoming} />
        </>
      ) : (
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 flex gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-500"><span className={state.stage === 0 ? "text-violet-700" : ""}>1 · Word cards</span><span>→</span><span className={state.stage === 1 ? "text-violet-700" : ""}>2 · Cloze review</span></div>
          {state.stage === 0 ? (
            <LearningStage
              words={words}
              initialIndex={state.learningIndex}
              onProgress={(learningIndex) => updateState({ learningIndex })}
              onComplete={() => updateState({ stage: 1, clozeIndex: 0, clozeAnswers: [], clozeAnswer: "", clozeResult: null })}
            />
          ) : (
            <ClozeStage
              shuffleKey={session?.id ?? "active-recall"}
              words={words}
              submitAnswers={submit}
              initialState={state}
              onProgress={(patch) => updateState(patch as Partial<ActiveRecallState>)}
              showRestartButton={false}
              stageLabel="STAGE 2 · ACTIVE RECALL"
              heading="Recall the words"
              instructions="Complete the cloze questions for today’s words. Your answers are checked together at the end."
              summaryTitle="ACTIVE RECALL COMPLETE"
              continueLabel="Finish today’s session"
              onComplete={async (correct, total) => {
                setFinished({ correct, total });
                await queryClient.invalidateQueries({ queryKey: ["student", "active-recall"] });
                setIsOpen(false);
              }}
            />
          )}
          {saveError && <p role="alert" className="mt-4 text-center text-sm text-amber-700">Your place could not be saved: {saveError}</p>}
          {submitError && <p role="alert" className="mt-4 text-center text-sm text-red-600">{submitError}</p>}
        </div>
      )}
    </div>
  );
}
