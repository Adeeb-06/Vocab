import Link from "next/link";
import { FiArrowRight, FiCheck, FiLock, FiPlay, FiRefreshCw } from "react-icons/fi";
import type { StudentLesson } from "@/lib/student/lessons";
import RecallGateButton from "./recall-gate-button";

interface LessonCardProps {
  lesson: StudentLesson;
  programTitle: string;
  index: number;
  showProgramLabel: boolean;
}

export default function LessonCard({ lesson, programTitle, index, showProgramLabel }: LessonCardProps) {
  const completed = lesson.isCompleted;
  const unlocked = lesson.isUnlocked;
  const current = lesson.isCurrent && unlocked;
  const stageLabels = ["Learning", "Practice", "Synonyms", "Cloze", "Results"];
  const currentStage = Math.min(stageLabels.length - 1, Math.max(0, lesson.progressStage ?? 0));
  const actionLabel = lesson.status === "IN_PROGRESS" ? "Continue Learning" : "Start Lesson";

  return (
    <article className={`rounded-2xl border p-4 transition-colors sm:rounded-[1.25rem] sm:p-5 ${current ? "border-primary/35 bg-sage/65 shadow-sm shadow-primary/5" : completed ? "border-border bg-card" : "border-border bg-card/80 hover:bg-card"}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center sm:gap-4">
          <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:mt-0 sm:h-11 sm:w-11 sm:rounded-2xl ${completed ? "bg-soft-green text-primary" : current ? "bg-primary text-white" : "bg-background text-muted"}`} aria-hidden="true">
            {completed ? <FiCheck className="h-5 w-5" /> : current ? <FiPlay className="h-4 w-4" /> : <FiLock className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1">
            {showProgramLabel && <p className="mb-1 truncate text-[0.65rem] font-bold uppercase tracking-[0.13em] text-primary/80">{programTitle}</p>}
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-xs font-bold tabular-nums text-muted">Lesson {lesson.lessonNumber || index + 1}</span>
              <h3 className="min-w-0 text-sm font-bold leading-5 text-foreground sm:text-base">{lesson.title}</h3>
              {current && <span className="inline-flex items-center gap-1 rounded-full bg-soft-orange px-2 py-0.5 text-[0.65rem] font-bold text-primary"><span className="h-1.5 w-1.5 rounded-full bg-accent" />Current</span>}
              {completed && <span className="inline-flex items-center gap-1 rounded-full bg-soft-green px-2 py-0.5 text-[0.65rem] font-bold text-primary"><FiCheck className="h-3 w-3" />Complete</span>}
              {!unlocked && <span className="inline-flex items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[0.65rem] font-semibold text-muted"><FiLock className="h-3 w-3" />Up next</span>}
            </div>
            <p className="mt-1 line-clamp-1 text-xs leading-5 text-muted sm:text-sm">{lesson.wordCount} words{lesson.description ? ` · ${lesson.description}` : ""}</p>
            {lesson.status === "IN_PROGRESS" && <div className="mt-2.5 max-w-xs" aria-label={`Current stage: ${stageLabels[currentStage]}, stage ${currentStage + 1} of ${stageLabels.length}`}><div className="mb-1 flex items-center justify-between gap-2 text-[0.68rem]"><span className="truncate font-semibold text-primary">{stageLabels[currentStage]}</span><span className="shrink-0 text-muted">Stage {currentStage + 1} of {stageLabels.length}</span></div><div className="grid grid-cols-5 gap-1" aria-hidden="true">{stageLabels.map((stage, step) => <span key={stage} className={`h-1 rounded-full ${step <= currentStage ? "bg-primary" : "bg-soft-green"}`} />)}</div></div>}
            {completed && lesson.score !== null && <p className="mt-1.5 text-xs font-semibold text-primary">Your score · {Math.round(lesson.score)}%</p>}
            {!unlocked && <p className="mt-1.5 text-xs text-muted">Complete the lesson before this one to unlock it.</p>}
          </div>
        </div>

        {unlocked ? completed ? <div className="grid w-full shrink-0 gap-2 sm:w-auto sm:grid-cols-2">
          <Link href={`/dashboard/lessons/${lesson.id}?mode=results`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-bold text-primary transition hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><FiCheck className="h-4 w-4" aria-hidden="true" />View results</Link>
          <Link href={`/dashboard/lessons/${lesson.id}?mode=retake`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><FiRefreshCw className="h-4 w-4 text-accent" aria-hidden="true" />Review words & cloze</Link>
        </div> : <RecallGateButton href={`/dashboard/lessons/${lesson.id}`} blocked={lesson.requiresRecall} backlogDays={lesson.recallBacklogDays} className={`inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-11 sm:w-auto sm:min-w-36 ${current ? "bg-primary text-white hover:bg-primary/90" : "border border-border bg-card text-primary hover:bg-sage"}`}>{actionLabel}<FiArrowRight className="h-4 w-4 text-accent" aria-hidden="true" /></RecallGateButton> : <span className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-background/80 px-4 text-sm font-semibold text-muted sm:min-h-11 sm:min-w-36"><FiLock className="h-3.5 w-3.5" aria-hidden="true" />Locked</span>}
      </div>
    </article>
  );
}
