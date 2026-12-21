import Link from "next/link";
import { FiArrowLeft, FiCheck } from "react-icons/fi";

export interface LessonStepProgress {
  current: number;
  total: number;
  context?: string;
}

interface Props {
  title: string;
  stage: number;
  stageNames: string[];
  wordCount: number;
  batch?: { current: number; total: number };
  progress: LessonStepProgress;
}

export default function LessonProgressHeader({ title, stage, stageNames, wordCount, batch, progress }: Props) {
  const total = Math.max(1, progress.total);
  const current = Math.min(Math.max(progress.current, 1), total);
  const percentage = Math.round((current / total) * 100);

  return (
    <header className="mx-auto mb-3 w-full max-w-4xl sm:mb-6">
      <section aria-label="Lesson progress" className="rounded-2xl border border-border bg-card px-3 py-2.5 shadow-[0_8px_24px_-20px_var(--primary)] sm:rounded-3xl sm:px-6 sm:py-5">
        <div className="flex items-center gap-2.5">
          <Link href="/dashboard/lessons" aria-label="Back to lessons" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-background text-primary transition hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-10 sm:w-10">
            <FiArrowLeft aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 items-baseline justify-between gap-2">
              <h1 className="truncate text-[1.05rem] font-bold leading-tight tracking-tight text-foreground sm:text-xl">{title}</h1>
              <span className="shrink-0 rounded-full bg-soft-green px-2.5 py-1 text-[0.64rem] font-bold tabular-nums text-primary sm:text-xs">{stage + 1}<span className="font-medium text-muted">/{stageNames.length}</span><span className="ml-1 font-semibold">step</span></span>
            </div>
            {batch && <span className="mt-1 inline-flex rounded-full bg-background px-2 py-0.5 text-[0.62rem] font-semibold text-muted sm:px-2.5 sm:text-xs">Batch {batch.current}/{batch.total}</span>}
          </div>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 text-[0.68rem] text-muted sm:mt-4 sm:text-sm">
          <p className="truncate"><span className="font-semibold text-foreground">{wordCount} words</span><span className="px-1.5 text-border">·</span>{stageNames[stage]}</p>
          <p className="shrink-0 font-semibold tabular-nums text-primary">{progress.context ? `${progress.context} · ` : ""}{current}<span className="font-normal text-muted">/{total}</span></p>
        </div>

        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-soft-green" role="progressbar" aria-label={`${stageNames[stage]} progress`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={current}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${percentage}%` }} />
        </div>

        <ol aria-label="Lesson stages" className="mt-2.5 grid grid-cols-5 gap-1 sm:mt-4 sm:gap-3">
          {stageNames.map((name, index) => {
            const completed = index < stage;
            const active = index === stage;
            const mobileNames = ["Learning", "Practice", "Synonyms", "Cloze", "Results"];
            return (
              <li key={name} aria-current={active ? "step" : undefined} className={`min-w-0 text-center text-[0.58rem] font-semibold leading-tight sm:text-left sm:text-xs ${active ? "text-primary" : "text-muted"}`}>
                <span className="inline-flex min-h-5 items-center justify-center gap-1 sm:gap-1.5">
                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[0.55rem] sm:h-5 sm:w-5 sm:text-[0.65rem] ${active ? "bg-accent text-foreground" : completed ? "bg-soft-green text-primary" : "bg-background text-muted"}`}>
                    {completed ? <FiCheck className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" /> : index + 1}
                  </span>
                  <span className="hidden truncate sm:inline">{name}</span>
                </span>
                <span className="block truncate sm:hidden">{mobileNames[index] ?? name}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </header>
  );
}
