"use client";

import { useEffect, useRef } from "react";
import { FiAlertCircle, FiBookOpen, FiLoader, FiX } from "react-icons/fi";
import { useStudentLesson } from "@/hooks/students/use-lesson-detail";
import LearningStage from "@/components/students/lessons/stages/learning-stage";

interface Props {
  lessonId: string;
  wordId: string;
  wordLabel: string;
  onClose: () => void;
}

export default function WordCardDialog({ lessonId, wordId, wordLabel, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { data, isLoading, isError, error, refetch, isFetching } = useStudentLesson(lessonId);
  const word = data?.lesson.items.find(({ word: item }) => item.id === wordId)?.word;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="word-card-dialog-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClose={onClose}
      className="m-auto max-h-[92dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto rounded-2xl border border-border bg-background p-0 text-foreground shadow-2xl shadow-foreground/20 backdrop:bg-foreground/45 backdrop:backdrop-blur-sm sm:w-[calc(100%-2rem)] sm:rounded-3xl"
    >
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-primary"><FiBookOpen aria-hidden="true" /></span><div className="min-w-0"><p className="text-[0.63rem] font-bold uppercase tracking-[0.13em] text-primary">Vocabulary card</p><h2 id="word-card-dialog-title" className="truncate text-sm font-bold text-foreground">{wordLabel}</h2></div></div>
        <button type="button" onClick={onClose} aria-label="Close vocabulary card" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background text-muted transition hover:bg-sage hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"><FiX className="h-5 w-5" aria-hidden="true" /></button>
      </div>

      <div className="p-3 sm:p-5">
        {isLoading && <div className="animate-pulse space-y-3" aria-label="Loading vocabulary card"><div className="h-7 w-36 rounded bg-soft-green" /><div className="h-20 rounded-2xl bg-soft-green" /><div className="h-36 rounded-2xl bg-soft-green" /></div>}
        {isError && <div role="alert" className="rounded-2xl border border-error/20 bg-card px-5 py-8 text-center"><FiAlertCircle className="mx-auto h-6 w-6 text-error" /><p className="mt-3 text-sm font-semibold text-foreground">Couldn&apos;t load this vocabulary card</p><p className="mt-1 text-sm text-muted">{error instanceof Error ? error.message : "Please try again."}</p><button type="button" onClick={() => refetch()} disabled={isFetching} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white disabled:opacity-60"><FiLoader className={isFetching ? "animate-spin" : "hidden"} aria-hidden="true" />Try again</button></div>}
        {!isLoading && !isError && word && <LearningStage words={[word]} initialIndex={0} onProgress={() => undefined} onComplete={onClose} modal />}
        {!isLoading && !isError && !word && <div className="rounded-2xl border border-border bg-card px-5 py-8 text-center"><p className="font-semibold text-foreground">This word is no longer in the lesson.</p><button type="button" onClick={onClose} className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white">Close</button></div>}
      </div>
    </dialog>
  );
}
