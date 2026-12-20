"use client";

import { FiAlertCircle, FiBookOpen, FiRefreshCw } from "react-icons/fi";
import { useStudentLessons } from "@/hooks/students/use-lessons";
import ContinueLearningCard from "./continue-learning-card";
import LearningProgressHero from "./learning-progress-hero";
import LessonList from "./lesson-list";

export default function LessonsPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useStudentLessons();

  if (isLoading) {
    return <div className="mx-auto max-w-5xl animate-pulse space-y-5" aria-label="Loading lessons"><div className="h-16 rounded-2xl bg-soft-green" /><div className="h-48 rounded-3xl bg-soft-green" /><div className="h-56 rounded-3xl bg-soft-green" /><div className="h-24 rounded-2xl bg-soft-green" /></div>;
  }

  if (isError) {
    return <section className="mx-auto max-w-3xl rounded-3xl border border-error/20 bg-card p-6 text-center shadow-sm sm:p-10" role="alert"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-orange text-error"><FiAlertCircle size={23} /></span><h2 className="mt-4 text-lg font-bold text-foreground">Couldn&apos;t load your lessons</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted">{error instanceof Error ? error.message : "Something went wrong. Please try again."}</p><button onClick={() => refetch()} disabled={isFetching} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-white transition hover:bg-primary/90 disabled:opacity-60"><FiRefreshCw className={isFetching ? "animate-spin" : ""} aria-hidden="true" /> Try again</button></section>;
  }

  const programs = data?.wordLists ?? [];
  const lessons = programs.flatMap((program) => program.lessons.map((lesson) => ({ lesson, programTitle: program.wordList.title })));
  const lessonItems = lessons.map((item, index) => ({
    ...item,
    startsProgram: index === 0 || lessons[index - 1].programTitle !== item.programTitle,
  }));
  const completedLessons = lessons.filter(({ lesson }) => lesson.isCompleted).length;
  const totalLessons = lessons.length;
  const totalWords = programs.reduce((total, program) => total + program.stats.totalWords, 0);
  const completion = totalLessons ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const mostRecentCompleted = [...lessons].reverse().find(({ lesson }) => lesson.isCompleted);
  const spotlight = data?.continueLesson
    ? { ...data.continueLesson, isFallbackReview: false }
    : mostRecentCompleted
      ? { wordListTitle: mostRecentCompleted.programTitle, lesson: mostRecentCompleted.lesson, isFallbackReview: true }
      : null;

  if (!totalLessons) {
    return <section className="mx-auto max-w-3xl rounded-3xl border border-border bg-card px-6 py-14 text-center shadow-sm sm:px-10 sm:py-20"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage text-primary"><FiBookOpen size={26} /></span><p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-primary">Your learning space</p><h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Your next chapter starts here</h1><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted">There aren&apos;t any lessons in your learning programs yet. Once lessons are added, they&apos;ll appear here.</p></section>;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 sm:space-y-7">
      <header className="flex items-end justify-between gap-3">
        <div><p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-primary sm:text-xs">Memora · Your vocabulary</p><h1 className="mt-1.5 text-[1.65rem] font-bold tracking-tight text-foreground sm:mt-2 sm:text-3xl">My Learning Journey</h1><p className="mt-1 text-sm text-muted sm:mt-1.5">Small steps. Stronger memory.</p></div>
        <span className="mb-0.5 shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-muted sm:px-3.5 sm:text-sm">{totalLessons} {totalLessons === 1 ? "lesson" : "lessons"}</span>
      </header>

      <LearningProgressHero completion={completion} completedLessons={completedLessons} totalLessons={totalLessons} totalWords={totalWords} />

      {spotlight && <ContinueLearningCard lesson={spotlight.lesson} programTitle={spotlight.wordListTitle} isFallbackReview={spotlight.isFallbackReview} />}

      <section aria-labelledby="lesson-path-heading" className="pt-1 sm:pt-2">
        <div className="mb-3 flex items-end justify-between gap-4 px-1 sm:mb-4"><div><p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-primary">One step at a time</p><h2 id="lesson-path-heading" className="mt-1 text-lg font-bold text-foreground sm:text-xl">Your learning path</h2></div><span className="text-xs font-medium text-muted">{completedLessons} of {totalLessons} complete</span></div>
        <LessonList lessons={lessonItems} />
      </section>
    </div>
  );
}
