import { FiBookOpen, FiCheck, FiLayers, FiTrendingUp } from "react-icons/fi";

interface LearningProgressHeroProps {
  completion: number;
  completedLessons: number;
  totalLessons: number;
  totalWords: number;
}

export default function LearningProgressHero({
  completion,
  completedLessons,
  totalLessons,
  totalWords,
}: LearningProgressHeroProps) {
  return (
    <section
      aria-label="Overall learning progress"
      className="relative isolate overflow-hidden rounded-[1.4rem] border border-border bg-gradient-to-br from-sage via-background to-soft-green/75 p-5 sm:rounded-[1.6rem] sm:p-7"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 -z-10 h-48 w-48 rounded-full bg-card/50 blur-2xl sm:h-64 sm:w-64" />
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-primary">
        <FiTrendingUp className="h-4 w-4" aria-hidden="true" /> Your journey so far
      </div>
      <div className="mt-4 flex items-center gap-4 sm:mt-5 sm:gap-7">
        <div
          role="img"
          aria-label={`${completion}% of lessons completed`}
          className="flex h-[6.1rem] w-[6.1rem] shrink-0 items-center justify-center rounded-full shadow-sm shadow-primary/10 sm:h-32 sm:w-32"
          style={{ background: `conic-gradient(var(--primary) ${completion}%, var(--soft-green) ${completion}% 100%)` }}
        >
          <div className="flex h-[5.25rem] w-[5.25rem] flex-col items-center justify-center rounded-full bg-card sm:h-[6.9rem] sm:w-[6.9rem]">
            <span className="text-[1.65rem] font-bold leading-none tracking-tight text-primary sm:text-3xl">{completion}%</span>
            <span className="mt-1 text-[0.62rem] font-semibold text-muted sm:text-xs">complete</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-bold leading-snug text-foreground sm:text-xl">Small steps. Stronger memory.</h2>
          <p className="mt-1.5 text-xs leading-5 text-muted sm:text-sm sm:leading-6">Every lesson adds another layer to what you know. Keep going at your own pace.</p>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-xs font-semibold text-foreground sm:mt-4 sm:gap-x-5 sm:text-sm">
            <span className="inline-flex items-center gap-1.5"><FiCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{completedLessons}<span className="font-medium text-muted">of {totalLessons} lessons</span></span>
            <span className="inline-flex items-center gap-1.5"><FiLayers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{totalWords}<span className="font-medium text-muted">words</span></span>
          </div>
        </div>
      </div>
      <div className="mt-5 flex items-center gap-2 border-t border-primary/10 pt-3 text-xs font-medium text-primary sm:mt-6 sm:pt-4 sm:text-sm">
        <FiBookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{completion === 100 ? "Wonderful work — your curriculum is complete." : completedLessons > 0 ? "Your consistency is building lasting vocabulary." : "Your first lesson is the start of something good."}</span>
      </div>
    </section>
  );
}
