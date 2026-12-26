"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiArrowRight, FiBookOpen, FiCheckCircle, FiClock, FiFilter, FiRefreshCw, FiSearch, FiX } from "react-icons/fi";
import { useStudentWordList } from "@/hooks/students/use-word-list";
import { setStudentWordPracticeStatus, type StudentTrackedWord } from "@/lib/student/word-list";
import WordCardDialog from "./word-card-dialog";

type FilterKey = "all" | "notLearned" | "learned" | "recalling" | "mastery" | "practice" | "practiced";

const filters: Array<{ key: FilterKey; label: string }> = [
  { key: "all", label: "All words" },
  { key: "notLearned", label: "Not learned" },
  { key: "learned", label: "Learned" },
  { key: "recalling", label: "Recalling" },
  { key: "mastery", label: "Mastery" },
  { key: "practice", label: "Needs practice" },
  { key: "practiced", label: "Practiced" },
];

function stateForBox(box: number) {
  if (box === 0) return { label: "Not learned", style: "bg-background text-muted" };
  if (box === 1) return { label: "Learned", style: "bg-soft-green text-primary" };
  if (box <= 4) return { label: "Recalling", style: "bg-sage text-primary" };
  return { label: "Mastery", style: "bg-primary text-white" };
}

function reviewDate(value: string | null, box?: number) {
  if (box === 6) return "Mastered";
  if (!value) return "Not scheduled";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not scheduled";
  if (date.getTime() <= Date.now()) return "Ready to review";
  return `Next · ${new Intl.DateTimeFormat("en-BD", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" }).format(date)}`;
}

function matchesFilter(word: StudentTrackedWord, filter: FilterKey) {
  switch (filter) {
    case "notLearned": return word.box === 0;
    case "learned": return word.box === 1;
    case "recalling": return word.box >= 2 && word.box <= 4;
    case "mastery": return word.box >= 5;
    case "practice": return word.practiceReasons.length > 0;
    case "practiced": return word.practiceCompleted;
    default: return true;
  }
}

function StageMeter({ box, nextReviewAt }: { box: number; nextReviewAt: string | null }) {
  const state = stateForBox(box);
  return (
    <div className="min-w-0" aria-label={`${state.label}, box ${box} of 6`}>
      <div className="flex flex-wrap items-center justify-between gap-1.5"><span className={`rounded-full px-2 py-0.5 text-[0.68rem] font-bold sm:py-1 sm:text-xs ${state.style}`}>{state.label}</span><span className="text-xs font-semibold tabular-nums text-muted">Box {box} <span className="font-normal">/ 6</span></span></div>
      <div className="mt-1.5 grid grid-cols-6 gap-1 sm:mt-2" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span key={index} className={`h-1 rounded-full sm:h-1.5 ${index < box ? "bg-primary" : "bg-soft-green"}`} />)}</div>
      <span className={`mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium sm:mt-2 ${reviewDate(nextReviewAt, box) === "Ready to review" ? "text-primary" : "text-muted"}`}><FiClock className="h-3.5 w-3.5" aria-hidden="true" />{reviewDate(nextReviewAt, box)}</span>
    </div>
  );
}

function WordRow({ word, onStudy, onPracticeStatus, updating }: { word: StudentTrackedWord; onStudy: (word: StudentTrackedWord) => void; onPracticeStatus: (word: StudentTrackedWord, done: boolean) => void; updating: boolean }) {
  return (
    <li className="rounded-2xl border border-border bg-card p-3 transition-colors hover:border-primary/20 sm:rounded-3xl sm:p-4">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-2 sm:grid-cols-1 sm:gap-3 lg:grid-cols-[minmax(0,1fr)_13rem_auto] lg:items-center lg:gap-4">
        <div className="col-span-2 min-w-0 sm:col-span-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
            <h3 className="max-w-full break-words text-lg font-bold leading-6 tracking-tight text-foreground sm:text-xl">{word.word}</h3>
            {word.partOfSpeech && <span className="rounded-md bg-background px-2 py-0.5 text-[0.68rem] font-medium text-muted">{word.partOfSpeech}</span>}
            {word.practiceReasons.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-soft-orange px-2 py-0.5 text-[0.65rem] font-bold text-foreground"><FiAlertCircle className="h-3 w-3 text-accent" aria-hidden="true" />Needs practice</span>}
            {word.practiceCompleted && <span className="inline-flex items-center gap-1 rounded-full bg-soft-green px-2 py-0.5 text-[0.65rem] font-bold text-primary"><FiCheckCircle className="h-3 w-3" aria-hidden="true" />Practiced</span>}
          </div>
          <p className="mt-1 line-clamp-2 text-sm leading-5 text-foreground/85 sm:leading-6">{word.meaningEn || word.meaningBn || "Meaning not added yet"}</p>
          {word.meaningBn && word.meaningEn && <p lang="bn" className="mt-0.5 line-clamp-1 text-sm leading-5 text-muted">{word.meaningBn}</p>}
          <p className="mt-1 truncate text-[0.7rem] font-medium text-muted sm:mt-2 sm:text-xs">{word.collectionTitle} <span className="px-1 text-border">/</span> {word.lessonTitle}</p>
        </div>

        <div className="min-w-0 rounded-xl bg-background/75 px-2.5 py-2 sm:px-3 sm:py-2.5 lg:px-3.5 lg:py-3">
          <StageMeter box={word.box} nextReviewAt={word.nextReviewAt} />
        </div>

        <div className={`grid gap-2 ${word.practiceReasons.length > 0 || word.practiceCompleted ? "col-span-2 grid-cols-2 sm:col-span-1" : "grid-cols-1"} lg:flex lg:flex-col`}>
          <button type="button" onClick={() => onStudy(word)} aria-haspopup="dialog" aria-label={`Open ${word.word} vocabulary card`} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:min-w-36 lg:px-4"><FiBookOpen className="h-4 w-4 text-accent" aria-hidden="true" /><span className="sm:hidden">Card</span><span className="hidden sm:inline">Study card</span></button>
          {(word.practiceReasons.length > 0 || word.practiceCompleted) && <button type="button" disabled={updating || !word.practiceStateLessonId} onClick={() => onPracticeStatus(word, !word.practiceCompleted)} className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60 sm:px-3 sm:text-sm lg:min-w-36 ${word.practiceCompleted ? "border-border bg-card text-muted hover:bg-background" : "border-primary/15 bg-soft-green text-primary hover:bg-sage"}`}>
            {updating ? <FiRefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : word.practiceCompleted ? <FiRefreshCw className="h-4 w-4" aria-hidden="true" /> : <FiCheckCircle className="h-4 w-4" aria-hidden="true" />}
            {updating ? "Saving…" : word.practiceCompleted ? "Undo done" : "Practice done"}
          </button>}
        </div>
      </div>
      {word.practiceReasons.length > 0 && <p className="mt-2 rounded-lg bg-soft-orange/35 px-2.5 py-1.5 text-xs leading-4 text-muted sm:mt-3 sm:rounded-xl sm:px-3 sm:py-2 sm:leading-5">{word.practiceReasons.includes("practice") && "Missed during word practice."}{word.practiceReasons.includes("practice") && word.practiceReasons.includes("cloze") && " "}{word.practiceReasons.includes("cloze") && "Missed more than once in the Cloze challenge."}</p>}
      {word.practiceCompleted && <p className="mt-2 text-xs font-medium text-primary">You marked this word as practiced. Use Undo done to restore its reminder.</p>}
    </li>
  );
}

export default function WordListPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch, isFetching } = useStudentWordList();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<"word" | "box" | "due">("word");
  const [selectedWord, setSelectedWord] = useState<StudentTrackedWord | null>(null);
  const practiceMutation = useMutation({
    mutationFn: ({ word, done }: { word: StudentTrackedWord; done: boolean }) => {
      if (!word.practiceStateLessonId) throw new Error("Could not find the saved practice result for this word.");
      return setStudentWordPracticeStatus({ lessonId: word.practiceStateLessonId, wordId: word.id, done });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["student", "word-list"] });
    },
  });
  const words = useMemo(() => data?.words ?? [], [data?.words]);
  const summary = data?.summary;
  const overview = [
    { label: "Not learned", value: summary?.notLearned ?? 0, tone: "text-muted", surface: "bg-card" },
    { label: "Learned", value: summary?.learned ?? 0, tone: "text-primary", surface: "bg-card" },
    { label: "Recalling", value: summary?.recalling ?? 0, tone: "text-primary", surface: "bg-sage/70" },
    { label: "Mastery", value: summary?.mastery ?? 0, tone: "text-primary", surface: "bg-soft-green/70" },
    { label: "Needs practice", value: summary?.needsPractice ?? 0, tone: "text-foreground", surface: "bg-soft-orange/70" },
  ];

  const visibleWords = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return words
      .filter((word) => matchesFilter(word, filter))
      .filter((word) => !normalized || [word.word, word.meaningEn, word.meaningBn, word.lessonTitle, word.collectionTitle].some((value) => value.toLocaleLowerCase().includes(normalized)))
      .sort((left, right) => {
        if (sort === "box") return left.box - right.box || left.word.localeCompare(right.word);
        if (sort === "due") return (left.nextReviewAt ? Date.parse(left.nextReviewAt) : Number.MAX_SAFE_INTEGER) - (right.nextReviewAt ? Date.parse(right.nextReviewAt) : Number.MAX_SAFE_INTEGER) || left.word.localeCompare(right.word);
        return left.word.localeCompare(right.word);
      });
  }, [filter, query, sort, words]);

  if (isLoading) return <div className="mx-auto max-w-5xl animate-pulse space-y-4" aria-label="Loading your word list"><div className="h-16 rounded-2xl bg-soft-green" /><div className="h-24 rounded-2xl bg-soft-green" /><div className="h-12 rounded-xl bg-soft-green" /><div className="h-40 rounded-2xl bg-soft-green" /><div className="h-40 rounded-2xl bg-soft-green" /></div>;

  if (isError) return <section role="alert" className="mx-auto max-w-2xl rounded-3xl border border-error/20 bg-card p-6 text-center sm:p-9"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-soft-orange text-error"><FiAlertCircle className="h-6 w-6" /></span><h1 className="mt-4 text-xl font-bold text-foreground">Couldn&apos;t load your word list</h1><p className="mt-2 text-sm leading-6 text-muted">{error instanceof Error ? error.message : "Please try again."}</p><button type="button" onClick={() => refetch()} disabled={isFetching} className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white disabled:opacity-60"><FiRefreshCw className={isFetching ? "animate-spin" : ""} aria-hidden="true" />Try again</button></section>;

  return (
    <div className="mx-auto max-w-5xl space-y-3 pb-2 sm:space-y-6">
      <header className="flex items-end justify-between gap-2 pr-11 md:pr-0 sm:gap-3">
        <div className="min-w-0"><p className="hidden text-xs font-bold uppercase tracking-[0.15em] text-primary sm:block">Your vocabulary shelf</p><h1 className="text-2xl font-bold leading-tight tracking-tight text-foreground sm:mt-1 sm:text-3xl">My Word List</h1><p className="mt-1 text-sm leading-5 text-muted">Track your words and review progress.</p></div>
        <span className="shrink-0 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs font-bold tabular-nums text-muted sm:px-3">{summary?.total ?? 0} words</span>
      </header>

      <section aria-label="Word progress summary">
        <details className="rounded-2xl border border-border bg-card px-3 py-2.5 sm:hidden">
          <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <span className="flex items-center justify-between gap-2"><span className="text-sm font-bold text-foreground">Your progress</span><span className="text-xs font-semibold text-primary">View totals <span aria-hidden="true">⌄</span></span></span>
            <span aria-hidden="true" className="mt-2 flex h-2 overflow-hidden rounded-full bg-background">
              {[summary?.notLearned ?? 0, summary?.learned ?? 0, summary?.recalling ?? 0, summary?.mastery ?? 0].map((value, index) => <span key={index} className={["bg-border", "bg-soft-green", "bg-success", "bg-primary"][index]} style={{ width: `${summary?.total ? value / summary.total * 100 : 0}%` }} />)}
            </span>
          </summary>
          <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border pt-2.5">
            {overview.map((item) => <div key={item.label} className="flex items-center justify-between gap-1"><span className="text-xs text-muted">{item.label}</span><span className={`text-sm font-bold tabular-nums ${item.tone}`}>{item.value}</span></div>)}
          </div>
        </details>
        <div className="mb-2 hidden items-center justify-between px-0.5 sm:flex"><h2 className="text-sm font-bold text-foreground">Your progress</h2><span className="text-xs text-muted">Live totals</span></div>
        <div className="hidden gap-2 sm:grid sm:grid-cols-3 xl:grid-cols-5">
          {overview.map((item) => <div key={item.label} className={`min-w-[7.25rem] snap-start rounded-2xl border border-border px-3.5 py-2.5 sm:min-w-0 sm:px-3 sm:py-3 ${item.surface}`}><p className="whitespace-nowrap text-xs font-semibold text-muted">{item.label}</p><p className={`mt-0.5 text-xl font-bold tabular-nums ${item.tone}`}>{item.value}</p></div>)}
        </div>
      </section>

      <section aria-label="Find a vocabulary word" className="space-y-2 rounded-2xl border border-border bg-card p-2.5 sm:space-y-3 sm:p-4">
        <div className="flex min-w-0 gap-2">
          <label className="relative min-w-0 flex-1"><span className="sr-only">Search words, meanings, and lessons</span><FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search words…" className="min-h-11 w-full rounded-xl border border-border bg-background pl-10 pr-10 text-base text-foreground outline-none placeholder:text-muted/80 focus:border-primary focus:ring-2 focus:ring-primary/10 sm:min-h-12 sm:text-sm" />{query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-sage hover:text-foreground"><FiX aria-hidden="true" /></button>}</label>
          <label className="hidden min-h-12 w-44 shrink-0 items-center gap-2 rounded-xl border border-border bg-background px-3 text-sm text-muted sm:flex"><FiFilter className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span className="sr-only">Sort words</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-foreground outline-none"><option value="word">A to Z</option><option value="box">Box position</option><option value="due">Review date</option></select></label>
        </div>
        <div className="-mx-1 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter words by learning stage">{filters.map(({ key, label }) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={`min-h-10 shrink-0 snap-start rounded-full px-3.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${filter === key ? "bg-primary text-white" : "bg-background text-muted hover:bg-sage hover:text-primary"}`}>{label}{key === "practice" && summary?.needsPractice ? <span className={`ml-1.5 tabular-nums ${filter === key ? "text-white/75" : "text-primary"}`}>{summary.needsPractice}</span> : key === "practiced" && summary?.practiceCompleted ? <span className={`ml-1.5 tabular-nums ${filter === key ? "text-white/75" : "text-primary"}`}>{summary.practiceCompleted}</span> : null}</button>)}</div>
      </section>

      <section aria-labelledby="tracked-words-heading">
        <div className="mb-2 flex items-end justify-between gap-3 px-0.5"><div><p className="hidden text-[0.63rem] font-bold uppercase tracking-[0.14em] text-primary sm:block">Your learning path</p><h2 id="tracked-words-heading" className="mt-0.5 text-base font-bold text-foreground sm:text-lg">{filter === "practice" ? "Words to revisit" : filter === "practiced" ? "Practice completed" : "Tracked words"}</h2><span aria-live="polite" className="text-xs font-medium tabular-nums text-muted">{visibleWords.length} {visibleWords.length === 1 ? "word" : "words"}</span></div><label className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2 text-muted sm:hidden"><FiFilter className="h-4 w-4 text-primary" aria-hidden="true" /><span className="sr-only">Sort words</span><select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="bg-transparent text-xs font-semibold text-foreground outline-none"><option value="word">A to Z</option><option value="box">Box position</option><option value="due">Review date</option></select></label></div>
        {practiceMutation.isError && <p role="alert" className="mb-2 rounded-xl border border-error/20 bg-soft-orange/50 px-3 py-2.5 text-sm text-error">{practiceMutation.error instanceof Error ? practiceMutation.error.message : "Could not update practice status."}</p>}
        {visibleWords.length ? <ul className="space-y-2.5">{visibleWords.map((word) => <WordRow key={word.id} word={word} onStudy={setSelectedWord} onPracticeStatus={(target, done) => practiceMutation.mutate({ word: target, done })} updating={practiceMutation.isPending && practiceMutation.variables?.word.id === word.id} />)}</ul> : words.length ? <div className="rounded-2xl border border-border bg-card px-5 py-9 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-sage text-primary"><FiSearch className="h-5 w-5" /></span><h3 className="mt-3 font-bold text-foreground">No matching words</h3><p className="mt-1 text-sm text-muted">Try another search or clear the stage filter.</p><button type="button" onClick={() => { setQuery(""); setFilter("all"); }} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-bold text-primary hover:bg-sage">Clear filters <FiX aria-hidden="true" /></button></div> : <div className="rounded-2xl border border-border bg-card px-5 py-9 text-center"><span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-sage text-primary"><FiCheckCircle className="h-5 w-5" /></span><h3 className="mt-3 font-bold text-foreground">Your word list is ready to grow</h3><p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted">Words from your available lessons will appear here as your learning journey opens them.</p><Link href="/dashboard/lessons" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white">Go to lessons <FiArrowRight aria-hidden="true" /></Link></div>}
      </section>
      {selectedWord && <WordCardDialog lessonId={selectedWord.lessonId} wordId={selectedWord.id} wordLabel={selectedWord.word} onClose={() => setSelectedWord(null)} />}
    </div>
  );
}
