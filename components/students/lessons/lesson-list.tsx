import { FiBookOpen } from "react-icons/fi";
import type { StudentLesson } from "@/lib/student/lessons";
import LessonCard from "./lesson-card";

interface LessonListProps {
  lessons: { lesson: StudentLesson; programTitle: string; startsProgram: boolean }[];
}

export default function LessonList({ lessons }: LessonListProps) {
  if (!lessons.length) {
    return <div className="px-6 py-12 text-center"><FiBookOpen className="mx-auto text-3xl text-muted" /><h3 className="mt-3 font-semibold text-foreground">No lessons available</h3><p className="mt-1 text-sm text-muted">Lessons will appear here once they&apos;re added to your program.</p></div>;
  }

  return (
    <ol className="relative space-y-3 px-4 py-5 sm:space-y-4 sm:px-6 sm:py-6" aria-label="Lessons in learning order">
      {lessons.map(({ lesson, programTitle, startsProgram }, index) => (
        <li key={lesson.id} className="relative pl-9 sm:pl-11">
          {index < lessons.length - 1 && <span aria-hidden="true" className="absolute bottom-[-0.85rem] left-[0.85rem] top-9 w-px bg-border sm:bottom-[-1.1rem] sm:left-[1.1rem] sm:top-10" />}
          <span aria-hidden="true" className={`absolute left-1 top-4 z-10 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-card sm:left-1.5 sm:top-[1.15rem] sm:h-7 sm:w-7 ${lesson.isCompleted ? "bg-primary text-white" : lesson.isCurrent ? "bg-accent text-foreground" : "bg-soft-green text-primary"}`}>
            {lesson.isCompleted ? <span className="text-xs font-bold">✓</span> : <span className="h-1.5 w-1.5 rounded-full bg-current sm:h-2 sm:w-2" />}
          </span>
          <LessonCard lesson={lesson} programTitle={programTitle} index={index} showProgramLabel={startsProgram} />
        </li>
      ))}
    </ol>
  );
}
