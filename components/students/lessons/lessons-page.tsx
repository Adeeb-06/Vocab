"use client";

import { FiAlertCircle, FiBookOpen, FiRefreshCw } from "react-icons/fi";
import { useStudentLessons } from "@/hooks/students/use-lessons";
import ContinueLearningCard from "./continue-learning-card";
import LearningProgressHero from "./learning-progress-hero";
import LessonList from "./lesson-list";

export default function LessonsPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useStudentLessons();

  if (isLoading) {
    return <div className="mx-auto max-w-5xl animate-pulse space-y-3.5 sm:space-y-5" aria-label="Loading lessons"><div className="h-14 rounded-2xl bg-soft-green" /><div className="h-24 rounded-2xl bg-soft-green" /><div className="h-44 rounded-2xl bg-soft-green" /><div className="h-20 rounded-2xl bg-soft-green" /></div>;
  }

  if (isError) {
    return <section className="mx-auto max-w-3xl rounded-2xl border border-error/20 bg-card p-5 text-center shadow-sm sm:rounded-3xl sm:p-10" role="alert"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-soft-orange text-error"><FiAlertCircle size={21} /></span><h2 className="mt-3 text-lg font-bold text-foreground">Couldn&apos;t load your lessons</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">{error instanceof Error ? error.message : "Something went wrong. Please try again."}</p><button onClick={() => refetch()} disabled={isFetching} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"><FiRefreshCw className={isFetching ? "animate-spin" : ""} aria-hidden="true" /> Try again</button></section>;
  }

  const collections = data?.collections ?? [];
  const lessons = collections.flatMap((collection) => collection.lessons.map((lesson) => ({ lesson, programTitle: collection.title })));
  const completedLessons = lessons.filter(({ lesson }) => lesson.isCompleted).length;
  const totalLessons = lessons.length;
  const totalWords = collections.reduce((total, collection) => total + collection.stats.totalWords, 0);
  const completion = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const mostRecentCompleted = [...lessons].reverse().find(({ lesson }) => lesson.isCompleted);
  const spotlight = data?.continueLesson
    ? { ...data.continueLesson, isFallbackReview: false }
    : mostRecentCompleted
      ? { collectionTitle: mostRecentCompleted.programTitle, lesson: mostRecentCompleted.lesson, isFallbackReview: true }
      : null;

  if (!totalLessons) {
    return <section className="mx-auto max-w-3xl rounded-2xl border border-border bg-card px-5 py-9 text-center shadow-sm sm:rounded-3xl sm:px-10 sm:py-14"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-sage text-primary"><FiBookOpen size={23} /></span><p className="mt-4 text-[0.65rem] font-bold uppercase tracking-[0.15em] text-primary">Your learning space</p><h1 className="mt-1.5 text-xl font-bold tracking-tight text-foreground sm:text-3xl">Your next chapter starts here</h1><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">There aren&apos;t any published lessons yet. Once lessons are published, they&apos;ll appear here.</p></section>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-3.5 pb-2 sm:space-y-5 lg:space-y-6">
      <header className="flex items-end justify-between gap-3">
        <div className="min-w-0"><p className="text-[0.62rem] font-bold uppercase tracking-[0.15em] text-primary sm:text-xs">Your vocabulary</p><h1 className="mt-1 text-[1.55rem] font-bold leading-tight tracking-tight text-foreground sm:mt-1.5 sm:text-3xl">My Lessons</h1><p className="mt-1 text-xs text-muted sm:mt-1.5 sm:text-sm">Small steps. Stronger memory.</p></div>
        <span className="mb-0.5 shrink-0 rounded-full border border-border bg-card px-2.5 py-1.5 text-[0.65rem] font-semibold tabular-nums text-muted sm:px-3.5 sm:text-xs">{totalLessons} lessons</span>
      </header>

      <LearningProgressHero completion={completion} completedLessons={completedLessons} totalLessons={totalLessons} totalWords={totalWords} />

      {spotlight && <ContinueLearningCard lesson={spotlight.lesson} programTitle={spotlight.collectionTitle} isFallbackReview={spotlight.isFallbackReview} />}

      <section aria-labelledby="lesson-path-heading" className="pt-0.5 sm:pt-1">
        <div className="mb-2.5 flex items-end justify-between gap-3 px-0.5 sm:mb-3.5"><div><p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-primary sm:text-xs">One step at a time</p><h2 id="lesson-path-heading" className="mt-0.5 text-base font-bold text-foreground sm:mt-1 sm:text-xl">Your programs</h2></div><span className="shrink-0 text-[0.68rem] font-medium tabular-nums text-muted sm:text-xs">{completedLessons}/{totalLessons} complete</span></div>
        <LessonList collections={collections} />
      </section>
    </div>
  );
}
