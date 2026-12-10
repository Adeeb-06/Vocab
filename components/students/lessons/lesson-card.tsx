import Link from "next/link";
import {
  FiCheck,
  FiChevronRight,
  FiLock,
  FiPlay,
} from "react-icons/fi";
import type { StudentLesson } from "@/lib/student/lessons";

interface LessonCardProps {
  lesson: StudentLesson;
}

export default function LessonCard({ lesson }: LessonCardProps) {
  const completed = lesson.isCompleted;
  const unlocked = lesson.isUnlocked;
  const stageLabels = ["Learning", "Practice", "Cloze", "Results"];
  const currentStage = lesson.progressStage ?? 0;

  return (
    <div
      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-4 transition sm:gap-4 sm:p-5 ${
        completed
          ? "border-emerald-100 bg-emerald-50/40"
          : unlocked
            ? "border-violet-200 bg-white shadow-sm"
            : "border-zinc-100 bg-zinc-50/70"
      }`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
          completed
            ? "bg-emerald-100 text-emerald-700"
            : unlocked
              ? "bg-violet-100 text-violet-700"
              : "bg-zinc-200/70 text-zinc-400"
        }`}
      >
        {completed ? (
          <FiCheck size={20} />
        ) : unlocked ? (
          <FiPlay size={19} />
        ) : (
          <FiLock size={18} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            className={`font-semibold ${
              unlocked ? "text-zinc-900" : "text-zinc-400"
            }`}
          >
            {lesson.title}
          </h3>

          {completed && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
              Completed
            </span>
          )}

          {unlocked && !completed && (
            <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-700">
              {lesson.status === "IN_PROGRESS" ? "In progress" : "Start"}
            </span>
          )}
        </div>

        <p className="mt-1 line-clamp-2 text-sm leading-5 text-zinc-500">
          {lesson.wordCount} words{lesson.description ? ` · ${lesson.description}` : ""}
        </p>
        {lesson.status === "IN_PROGRESS" && (
          <div className="mt-3 max-w-sm" aria-label={`Currently in ${stageLabels[currentStage]} stage, stage ${currentStage + 1} of 4`}>
            <div className="mb-1.5 flex items-center justify-between text-xs text-zinc-500">
              <span>{stageLabels[currentStage]} stage</span>
              <span>Step {currentStage + 1} of 4</span>
            </div>
            <div className="grid grid-cols-4 gap-1" aria-hidden="true">
              {stageLabels.map((label, index) => <span key={label} className={`h-1.5 rounded-full ${index <= currentStage ? "bg-violet-500" : "bg-zinc-200"}`} />)}
            </div>
          </div>
        )}
        {completed && lesson.score !== null && (
          <p className="mt-2 text-xs font-medium text-emerald-700">Final score: {Math.round(lesson.score)}%</p>
        )}
      </div>

      {unlocked ? (
        <Link
          href={`/dashboard/lessons/${lesson.id}`}
          className={`flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition sm:px-3 sm:text-sm ${
            completed
              ? "text-emerald-700 hover:bg-emerald-100"
              : "bg-violet-600 text-white hover:bg-violet-700"
          }`}
        >
          <span>
            {completed ? "Review" : lesson.status === "IN_PROGRESS" ? "Continue" : "Start"}
          </span>
          <FiChevronRight size={17} />
        </Link>
      ) : (
        <span className="shrink-0 px-2 text-xs text-zinc-400">
          Locked
        </span>
      )}
    </div>
  );
}
