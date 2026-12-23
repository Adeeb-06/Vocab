"use client";

import { FiBookOpen, FiCheck, FiCheckCircle, FiLayers, FiTarget } from "react-icons/fi";

interface Props {
  lessonTitle: string;
  reviewWords: string[];
  extraCareWords: string[];
  practiceCorrect: number;
  practiceTotal: number;
  clozeCorrect: number;
  clozeTotal: number;
  synonymCorrect: number;
  synonymTotal: number;
  saving: boolean;
  finishLabel?: string;
  onFinish: () => void;
}

export default function ResultsStage({
  lessonTitle,
  reviewWords,
  extraCareWords,
  practiceCorrect,
  practiceTotal,
  clozeCorrect,
  clozeTotal,
  synonymCorrect,
  synonymTotal,
  saving,
  finishLabel = "Complete lesson",
  onFinish,
}: Props) {
  const correct = practiceCorrect + synonymCorrect + clozeCorrect;
  const attempted = practiceTotal + synonymTotal + clozeTotal;
  const score = attempted ? Math.round((correct / attempted) * 100) : 0;
  const performance = [
    { label: "Word Practice", correct: practiceCorrect, total: practiceTotal },
    { label: "Word Connections", correct: synonymCorrect, total: synonymTotal },
    { label: "Cloze Challenge", correct: clozeCorrect, total: clozeTotal },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 pb-2 sm:space-y-5">
      <section className="relative isolate overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-sage via-background to-soft-green/75 p-5 sm:p-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 -z-10 h-48 w-48 rounded-full bg-card/50 blur-2xl sm:h-64 sm:w-64" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-7">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full bg-card/80 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-primary"><FiCheckCircle className="h-4 w-4" aria-hidden="true" /> Lesson summary</span>
            <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">Lesson complete</h1>
            <p className="mt-1 text-sm font-semibold text-primary">{lessonTitle}</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-muted">{score >= 90 ? "Excellent work. You’re building strong, lasting word connections." : score >= 70 ? "Nice progress. A little review will help these words stick." : "Every attempt is progress. Review the words below and keep building from here."}</p>
          </div>
          <div className="flex shrink-0 items-center gap-4 rounded-2xl border border-card/80 bg-card/75 p-3 sm:flex-col sm:gap-1 sm:p-4">
            <div role="img" aria-label={`Overall accuracy ${score}%`} className="flex h-[5.25rem] w-[5.25rem] items-center justify-center rounded-full sm:h-28 sm:w-28" style={{ background: `conic-gradient(var(--primary) ${score}%, var(--soft-green) ${score}% 100%)` }}>
              <span className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-card text-2xl font-bold tabular-nums text-primary sm:h-24 sm:w-24 sm:text-3xl">{score}%</span>
            </div>
            <div className="sm:text-center"><p className="text-sm font-bold text-foreground">Overall accuracy</p><p className="mt-0.5 text-xs text-muted">{correct} correct of {attempted} questions</p></div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 divide-x divide-primary/10 border-t border-primary/10 pt-4 sm:mt-6 sm:pt-5">
          <div className="px-2 first:pl-0 sm:px-4"><div className="flex items-center gap-1.5 text-primary"><FiBookOpen className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="text-[0.68rem] font-semibold sm:text-xs">Words learned</span></div><p className="mt-1.5 text-lg font-bold tabular-nums text-foreground sm:text-xl">{practiceTotal}</p></div>
          <div className="px-2 sm:px-4"><div className="flex items-center gap-1.5 text-primary"><FiLayers className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="text-[0.68rem] font-semibold sm:text-xs">Connections</span></div><p className="mt-1.5 text-lg font-bold tabular-nums text-foreground sm:text-xl">{synonymTotal}</p></div>
          <div className="px-2 last:pr-0 sm:px-4"><div className="flex items-center gap-1.5 text-primary"><FiTarget className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="text-[0.68rem] font-semibold sm:text-xs">Cloze checks</span></div><p className="mt-1.5 text-lg font-bold tabular-nums text-foreground sm:text-xl">{clozeTotal}</p></div>
        </div>
      </section>

      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">How it went</p><h2 className="mt-1 text-lg font-bold text-foreground">Your practice breakdown</h2></div><span className="text-xs font-medium text-muted">{attempted} questions</span></div>
        <div className="mt-5 space-y-5">
          {performance.map(({ label, correct: skillCorrect, total }) => {
            const percent = total ? Math.round((skillCorrect / total) * 100) : 0;
            return <div key={label}><div className="flex items-center justify-between gap-3 text-sm"><span className="font-semibold text-foreground">{label}</span><span className="shrink-0 font-semibold tabular-nums text-muted">{skillCorrect}<span className="font-normal"> / {total}</span><span className="ml-2 text-xs">{percent}%</span></span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-background" role="progressbar" aria-label={`${label} accuracy`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={skillCorrect}><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} /></div></div>;
          })}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-foreground">Words to review</h2><span className="rounded-full bg-soft-orange px-2.5 py-1 text-xs font-bold text-primary">{reviewWords.length}</span></div>
          <p className="mt-1 text-sm leading-5 text-muted">Words that needed a second look during practice.</p>
          {reviewWords.length ? <ul className="mt-4 flex flex-wrap gap-2">{reviewWords.map((word, index) => <li key={`${word}-${index}`} className="rounded-full border border-error/20 bg-error/10 px-3 py-1.5 text-sm font-semibold text-error">{word}</li>)}</ul> : <p className="mt-4 rounded-xl bg-sage/60 px-3 py-3 text-sm leading-5 text-primary">No words were missed in practice. Strong recall!</p>}
        </section>

        <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3"><h2 className="font-bold text-foreground">Needs extra care</h2><span className="rounded-full bg-sage px-2.5 py-1 text-xs font-bold text-primary">{extraCareWords.length}</span></div>
          <p className="mt-1 text-sm leading-5 text-muted">Words missed more than once in the Cloze challenge.</p>
          {extraCareWords.length ? <ul className="mt-4 flex flex-wrap gap-2">{extraCareWords.map((word, index) => <li key={`${word}-${index}`} className="rounded-full border border-soft-orange bg-soft-orange/45 px-3 py-1.5 text-sm font-semibold text-foreground">{word}</li>)}</ul> : <p className="mt-4 rounded-xl bg-background px-3 py-3 text-sm leading-5 text-muted">No words needed repeated Cloze review.</p>}
        </section>
      </div>

      <button type="button" onClick={onFinish} disabled={saving} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-sm shadow-primary/10 transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60">{saving ? "Saving your progress..." : finishLabel}<FiCheck className="h-4 w-4" aria-hidden="true" /></button>
    </div>
  );
}
