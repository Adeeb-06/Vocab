import Link from "next/link";
import { FiArrowRight, FiBookOpen, FiCheck, FiPlay } from "react-icons/fi";
import type { StudentLesson } from "@/lib/student/lessons";

interface ContinueLearningCardProps {
  lesson: StudentLesson;
  programTitle: string;
  isFallbackReview?: boolean;
}

export default function ContinueLearningCard({ lesson, programTitle, isFallbackReview = false }: ContinueLearningCardProps) {
  const stageLabels = ["Learning", "Practice", "Synonyms", "Cloze", "Results"];
  const currentStage = Math.min(stageLabels.length - 1, Math.max(0, lesson.progressStage ?? 0));
  const inProgress = lesson.status === "IN_PROGRESS";
  const completed = lesson.isCompleted;
  const actionLabel = completed ? "Review Lesson" : inProgress ? "Continue Learning" : "Start Lesson";

  return (
    <section aria-label={completed ? "Review a lesson" : "Continue learning"} className="relative isolate overflow-hidden rounded-[1.4rem] bg-primary p-5 text-white shadow-lg shadow-primary/15 sm:rounded-[1.6rem] sm:p-7">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 -z-10 h-44 w-44 rounded-full border-[22px] border-white/5 sm:h-56 sm:w-56" />
      <div aria-hidden="true" className="pointer-events-none absolute bottom-0 right-10 h-1.5 w-20 rounded-t-full bg-accent/90 sm:right-16" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-white/70">
            <span>{isFallbackReview ? "A moment to look back" : inProgress ? "Pick up where you left off" : "Ready when you are"}</span>
            <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
            <span className="max-w-full truncate">{programTitle}</span>
          </div>
          <div className="mt-3 flex items-start gap-3 sm:mt-4 sm:gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-accent ring-1 ring-white/10 sm:h-12 sm:w-12" aria-hidden="true">
              {completed ? <FiCheck className="h-5 w-5" /> : inProgress ? <FiBookOpen className="h-5 w-5" /> : <FiPlay className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white/70">Lesson {lesson.lessonNumber}</p>
              <h2 className="mt-0.5 text-xl font-bold leading-tight tracking-tight sm:text-2xl">{lesson.title}</h2>
              <p className="mt-1.5 line-clamp-2 max-w-2xl text-xs leading-5 text-white/75 sm:text-sm sm:leading-6">{lesson.description || "A focused set of words to grow your English, one step at a time."}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium text-white/75 sm:mt-4 sm:text-sm">
                <span>{lesson.wordCount} words</span>
                {lesson.score !== null && completed && <span>Score {Math.round(lesson.score)}%</span>}
                {inProgress && <span className="rounded-full bg-white/10 px-2.5 py-1 text-white">{stageLabels[currentStage]} · {currentStage + 1} of {stageLabels.length}</span>}
                {inProgress && <div className="flex w-24 gap-1" aria-label={`${stageLabels[currentStage]} stage, ${currentStage + 1} of ${stageLabels.length}`} role="img">{stageLabels.map((stage, index) => <span key={stage} className={`h-1.5 flex-1 rounded-full ${index <= currentStage ? "bg-accent" : "bg-white/20"}`} />)}</div>}
              </div>
            </div>
          </div>
        </div>
        <Link href={`/dashboard/lessons/${lesson.id}`} className="inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-card px-5 text-sm font-bold text-primary shadow-sm transition hover:bg-soft-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto sm:min-w-48 sm:min-h-14 sm:text-base">
          {actionLabel}<FiArrowRight className="h-4 w-4 text-accent" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
