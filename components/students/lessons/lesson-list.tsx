"use client";

import { useState } from "react";
import { FiBookOpen, FiCheck, FiChevronDown, FiLayers, FiPlay } from "react-icons/fi";
import type { StudentLessonCollection } from "@/lib/student/lessons";
import LessonCard from "./lesson-card";

interface LessonListProps {
  collections: StudentLessonCollection[];
}

export default function LessonList({ collections }: LessonListProps) {
  const [openCollectionId, setOpenCollectionId] = useState<string | null>(null);

  if (!collections.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card/70 px-6 py-10 text-center sm:rounded-3xl sm:py-12">
        <FiBookOpen className="mx-auto text-3xl text-muted" aria-hidden="true" />
        <h3 className="mt-3 font-semibold text-foreground">No lessons available yet</h3>
        <p className="mt-1 text-sm text-muted">Published lessons will appear here when they are ready.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-label="Learning programs and lesson collections">
      {collections.map((collection) => {
        const collectionKey = `${collection.kind}:${collection.id}`;
        const isOpen = openCollectionId === collectionKey;
        const currentLesson = collection.currentLesson;
        const collectionId = `collection-lessons-${collection.kind.toLowerCase()}-${collection.id}`;
        const progressWidth = `${collection.stats.completionPercentage}%`;

        return (
          <section key={`${collection.kind}-${collection.id}`} className={`overflow-hidden rounded-2xl border bg-card transition-colors sm:rounded-3xl ${isOpen ? "border-primary/25 shadow-sm shadow-primary/[0.04]" : "border-border"}`}>
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={collectionId}
              onClick={() => setOpenCollectionId((current) => current === collectionKey ? null : collectionKey)}
              className="group block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary"
            >
              <span className="flex items-start gap-3.5 px-4 py-4 sm:items-center sm:gap-4 sm:px-5 sm:py-[1.125rem]">
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:mt-0 sm:h-11 sm:w-11 sm:rounded-2xl ${isOpen ? "bg-primary text-white" : "bg-sage text-primary"}`} aria-hidden="true">
                  <FiLayers className="h-[1.125rem] w-[1.125rem]" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted">{collection.kind === "PROGRAM" ? "Learning program" : "Word list"}</span>
                    {collection.stats.completedLessons === collection.stats.totalLessons && <span className="inline-flex items-center gap-1 rounded-full bg-soft-green px-2 py-0.5 text-[0.62rem] font-bold text-primary"><FiCheck aria-hidden="true" />Complete</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-base font-bold tracking-tight text-foreground sm:text-lg">{collection.title}</span>

                  <span className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted sm:mt-3 sm:text-[0.8rem]">
                    <span className="font-semibold tabular-nums text-foreground">{collection.stats.completedLessons} of {collection.stats.totalLessons} lessons</span>
                    <span aria-hidden="true" className="h-1 w-1 rounded-full bg-border" />
                    <span>{collection.stats.totalWords.toLocaleString()} words</span>
                    <span aria-hidden="true" className="h-1 w-1 rounded-full bg-border" />
                    <span className="font-semibold tabular-nums text-primary">{collection.stats.completionPercentage}% complete</span>
                  </span>

                  <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-soft-green sm:mt-3" role="progressbar" aria-label={`${collection.title} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={collection.stats.completionPercentage}>
                    <span className="block h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: progressWidth }} />
                  </span>

                  {currentLesson && (
                    <span className="mt-2.5 flex min-w-0 items-center gap-1.5 text-xs text-muted sm:mt-3">
                      <FiPlay className="h-3 w-3 shrink-0 text-accent" aria-hidden="true" />
                      <span className="shrink-0 font-semibold text-primary">Up next</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">Lesson {currentLesson.lessonNumber}: {currentLesson.title}</span>
                    </span>
                  )}
                </span>

                <span className="mt-0.5 flex shrink-0 flex-col items-center gap-1 text-muted sm:mt-0 sm:flex-row sm:gap-2.5">
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full border border-border bg-background transition-transform duration-200 group-hover:border-primary/30 group-hover:text-primary ${isOpen ? "rotate-180" : ""}`} aria-hidden="true">
                    <FiChevronDown className="h-4 w-4" />
                  </span>
                  <span className="hidden text-xs font-semibold text-primary sm:inline">{isOpen ? "Hide lessons" : "View lessons"}</span>
                </span>
              </span>
            </button>

            <div id={collectionId} hidden={!isOpen} className="border-t border-border bg-background/55 px-3 py-3 sm:px-4 sm:py-4">
              {collection.description && <p className="mb-3 px-1 text-xs leading-5 text-muted sm:px-2 sm:text-sm">{collection.description}</p>}
              <ol className="relative space-y-2.5 sm:space-y-3" aria-label={`Lessons in ${collection.title}`}>
                {collection.lessons.map((lesson, index) => (
                  <li key={lesson.id} className="relative pl-6 sm:pl-8">
                    {index < collection.lessons.length - 1 && <span aria-hidden="true" className="absolute bottom-[-0.8rem] left-[0.65rem] top-8 w-px bg-border sm:bottom-[-0.9rem] sm:left-[0.82rem] sm:top-9" />}
                    <span aria-hidden="true" className={`absolute left-0 top-3 z-10 flex h-5 w-5 items-center justify-center rounded-full ring-4 ring-background sm:top-4 sm:h-6 sm:w-6 ${lesson.isCompleted ? "bg-primary text-white" : lesson.isCurrent ? "bg-accent text-foreground" : "bg-soft-green text-primary"}`}>
                      {lesson.isCompleted ? <FiCheck className="h-3 w-3" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                    </span>
                    <LessonCard lesson={lesson} programTitle={collection.title} index={index} showProgramLabel={false} />
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}
    </div>
  );
}
