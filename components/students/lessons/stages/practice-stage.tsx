"use client";

import { useEffect, useMemo, useState } from "react";
import { FiArrowRight, FiCheck, FiX } from "react-icons/fi";
import type { LessonResumeState, LessonWord } from "@/lib/student/lesson-detail";
import { playAnswerSound } from "@/lib/student/answer-sound";

interface Props {
  words: LessonWord[];
  initialState: Pick<LessonResumeState, "practiceIndex" | "practiceRetryIds" | "practiceCorrect" | "practiceFirstPassMisses" | "practiceRetryMisses" | "practiceAnswer" | "practiceFeedback">;
  onProgress: (patch: Partial<LessonResumeState>) => void;
  onComplete: (correct: number, missedIds: string[]) => void;
  onStepProgress?: (progress: { current: number; total: number; context?: string }) => void;
}

function shuffleWords(words: LessonWord[], seedText: string) {
  const shuffled = [...words];
  let seed = Array.from(seedText).reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 7);

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const swapIndex = seed % (index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

export default function PracticeStage({ words, initialState, onProgress, onComplete, onStepProgress }: Props) {
  const firstPassCount = words.length;
  const [retryIds, setRetryIds] = useState<string[]>(initialState.practiceRetryIds);
  const questions = useMemo(() => {
    const retries = new Set(retryIds);
    return [...words, ...words.filter((word) => retries.has(word.id))];
  }, [words, retryIds]);
  const [index, setIndex] = useState(() => Math.max(0, Math.min(initialState.practiceIndex, words.length + initialState.practiceRetryIds.length - 1)));
  const [answer, setAnswer] = useState(initialState.practiceAnswer);
  const [feedback, setFeedback] = useState<boolean | null>(initialState.practiceFeedback);
  const [firstPassCorrect, setFirstPassCorrect] = useState(initialState.practiceCorrect);
  const [firstPassMisses, setFirstPassMisses] = useState<string[]>(initialState.practiceFirstPassMisses);
  const [retryMisses, setRetryMisses] = useState<string[]>(initialState.practiceRetryMisses);
  useEffect(() => {
    onStepProgress?.({ current: index + 1, total: questions.length, context: index >= firstPassCount ? "Review round" : "First pass" });
  }, [firstPassCount, index, onStepProgress, questions.length]);

  const word = questions[index];
  const options = useMemo(() => word ? shuffleWords(words, word.id) : [], [word, words]);

  if (!questions.length) {
    return <div className="rounded-3xl border border-border bg-card px-6 py-12 text-center"><h2 className="text-xl font-bold text-foreground">No practice questions available</h2><button onClick={() => onComplete(initialState.practiceCorrect, initialState.practiceRetryMisses)} className="mt-5 min-h-12 rounded-xl bg-primary px-5 font-semibold text-white">Continue</button></div>;
  }

  const sense = word.senses[0];
  const inRetry = index >= firstPassCount;
  function checkAnswer() {
    if (!options.some((option) => option.word === answer)) return;
    const isCorrect = answer.trim().toLocaleLowerCase() === word.word.trim().toLocaleLowerCase();
    playAnswerSound(isCorrect);
    setFeedback(isCorrect);
    onProgress({ practiceFeedback: isCorrect });
  }

  function nextQuestion() {
    if (feedback === null) return;
    const wasCorrect = feedback;
    const nextCorrect = firstPassCorrect + (!inRetry && wasCorrect ? 1 : 0);
    const nextFirstMisses = !inRetry && !wasCorrect ? [...firstPassMisses, word.id] : firstPassMisses;
    const nextRetryMisses = !wasCorrect
      ? Array.from(new Set([...retryMisses, word.id]))
      : retryMisses;

    setFirstPassCorrect(nextCorrect);
    setFirstPassMisses(nextFirstMisses);
    setRetryMisses(nextRetryMisses);
    setAnswer("");
    setFeedback(null);
    onProgress({
      practiceCorrect: nextCorrect,
      practiceFirstPassMisses: nextFirstMisses,
      practiceRetryMisses: nextRetryMisses,
      practiceAnswer: "",
      practiceFeedback: null,
    });

    if (!inRetry && index === firstPassCount - 1) {
      if (nextFirstMisses.length) {
        setRetryIds(nextFirstMisses);
        setIndex(firstPassCount);
        onProgress({
          practiceIndex: firstPassCount,
          practiceRetryIds: nextFirstMisses,
          practiceFirstPassMisses: nextFirstMisses,
          practiceRetryMisses: nextRetryMisses,
        });
      } else {
        onComplete(nextCorrect, Array.from(new Set(nextRetryMisses)));
      }
    } else if (index === questions.length - 1) {
      onComplete(nextCorrect, Array.from(new Set(nextRetryMisses)));
    } else {
      setIndex((current) => current + 1);
      onProgress({ practiceIndex: index + 1 });
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl pb-2">
      <section className="overflow-hidden rounded-[1.35rem] border border-border bg-card shadow-[0_12px_40px_-28px_var(--primary)] sm:rounded-[1.6rem]">
        <div className="border-b border-border bg-sage/50 px-5 py-5 sm:px-8 sm:py-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-primary">Meaning</span>
            {sense?.partOfSpeech && <span className="rounded-full bg-card px-2.5 py-1 text-xs font-semibold text-muted">{sense.partOfSpeech}</span>}
          </div>
          <h3 className="mt-3 text-lg font-semibold leading-7 text-foreground sm:text-xl sm:leading-8">{sense?.meaningEn || "Meaning not available"}</h3>
          {sense?.meaningBn && <p lang="bn" className="mt-1 text-sm leading-6 text-muted sm:text-base">{sense.meaningBn}</p>}
        </div>

        <div className="p-5 sm:p-8">
          <div className="flex items-baseline justify-between gap-3"><h2 className="text-sm font-bold text-foreground">Choose the matching word</h2><span className="text-xs text-muted">{inRetry ? "Review round" : "First pass"}</span></div>
          <div className="mt-3 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:max-h-64 sm:grid-cols-3 sm:gap-2.5">
            {options.map((option) => {
              const selected = answer === option.word;
              return <button key={option.id} type="button" disabled={feedback !== null} aria-pressed={selected} onClick={() => { setAnswer(option.word); onProgress({ practiceAnswer: option.word }); }} className={`min-h-11 rounded-lg border px-2.5 py-2 text-left text-[0.82rem] font-semibold leading-tight transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed sm:min-h-10 sm:px-3 sm:py-2 sm:text-sm ${selected ? "border-primary bg-sage text-primary ring-1 ring-primary/15" : "border-border bg-card text-foreground hover:border-primary/30 hover:bg-background"}`}>{option.word}</button>;
            })}
          </div>

          {feedback === false && <div role="status" aria-live="polite" className="mt-4 flex items-start gap-3 rounded-xl border border-error/20 bg-error/10 p-3 text-sm text-error"><FiX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><p>Not quite. The answer is <strong>{word.word}</strong>.</p></div>}
        </div>
      </section>

      {feedback === null ? <button type="button" disabled={!options.some((option) => option.word === answer)} onClick={checkAnswer} className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-sm shadow-primary/10 transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-45 sm:mt-4">Check answer<FiCheck className="h-4 w-4" aria-hidden="true" /></button> : <button type="button" onClick={nextQuestion} className={`mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border px-5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:mt-4 ${feedback ? "animate-answer-correct border-primary bg-primary text-white hover:bg-primary/90" : "border-error/25 bg-error/10 text-error hover:bg-error/15"}`}>{feedback ? "Correct · Next question" : index === questions.length - 1 ? "Finish practice" : "Next question"}<FiArrowRight className="h-4 w-4" aria-hidden="true" /></button>}
    </div>
  );
}
