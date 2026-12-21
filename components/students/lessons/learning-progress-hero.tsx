import { FiBookOpen } from "react-icons/fi";

interface LearningProgressHeroProps {
  completion: number;
  completedLessons: number;
  totalLessons: number;
  totalWords: number;
}

export default function LearningProgressHero({ completion, completedLessons, totalLessons, totalWords }: LearningProgressHeroProps) {
  return (
    <section aria-label="Overall learning progress" className="grid grid-cols-[auto_1fr] items-center gap-3 rounded-2xl border border-border bg-sage/70 p-3.5 sm:gap-5 sm:rounded-3xl sm:p-5">
      <div
        role="img"
        aria-label={`${completion}% of lessons completed`}
        className="flex h-[4.65rem] w-[4.65rem] shrink-0 items-center justify-center rounded-full sm:h-24 sm:w-24"
        style={{ background: `conic-gradient(var(--primary) ${completion}%, var(--soft-green) ${completion}% 100%)` }}
      >
        <div className="flex h-[4rem] w-[4rem] flex-col items-center justify-center rounded-full bg-card sm:h-[5.2rem] sm:w-[5.2rem]">
          <span className="text-lg font-bold leading-none tabular-nums tracking-tight text-primary sm:text-2xl">{completion}%</span>
          <span className="mt-1 text-[0.58rem] font-semibold text-muted sm:text-[0.65rem]">complete</span>
        </div>
      </div>

      <div className="min-w-0">
        <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-primary sm:text-xs">Your progress</p>
        <p className="mt-1 text-sm font-bold leading-tight text-foreground sm:text-lg">{completedLessons} of {totalLessons} lessons complete</p>
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted sm:mt-2.5 sm:gap-x-4 sm:text-sm">
          <span className="inline-flex items-center gap-1.5"><FiBookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{totalWords.toLocaleString()} curriculum words</span>
        </div>
      </div>
    </section>
  );
}
