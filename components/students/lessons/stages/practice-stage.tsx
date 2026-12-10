"use client";

import { useMemo, useState } from "react";
import { FiArrowRight, FiCheck, FiX } from "react-icons/fi";
import type { LessonResumeState, LessonWord } from "@/lib/student/lesson-detail";

interface Props {
  words: LessonWord[];
  initialState: Pick<LessonResumeState, "practiceIndex" | "practiceRetryIds" | "practiceCorrect" | "practiceFirstPassMisses" | "practiceRetryMisses" | "practiceAnswer" | "practiceFeedback">;
  onProgress: (patch: Partial<LessonResumeState>) => void;
  onComplete: (correct: number, missedIds: string[]) => void;
}

function shuffleWords(words: LessonWord[], seedText: string) {
  const shuffled = [...words];
  let seed = Array.from(seedText).reduce(
    (value, character) => (value * 31 + character.charCodeAt(0)) >>> 0,
    7
  );

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const swapIndex = seed % (index + 1);
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }

  return shuffled;
}

export default function PracticeStage({ words, initialState, onProgress, onComplete }: Props) {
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

  const word = questions[index];
  const options = useMemo(
    () => word ? shuffleWords(words, word.id) : [],
    [word, words]
  );

  if (!questions.length) {
    return <div className="py-12 text-center"><h2 className="text-xl font-bold">No practice questions available</h2><button onClick={() => onComplete(initialState.practiceCorrect, initialState.practiceRetryMisses)} className="mt-5 rounded-xl bg-violet-600 px-5 py-3 text-white">Continue</button></div>;
  }

  const sense = word.senses[0];
  const inRetry = index >= firstPassCount;
  const passIndex = inRetry ? index - firstPassCount : index;
  const passCount = inRetry ? questions.length - firstPassCount : firstPassCount;

  function checkAnswer() {
    const isCorrect = answer.trim().toLocaleLowerCase() === word.word.trim().toLocaleLowerCase();
    setFeedback(isCorrect);
    onProgress({ practiceFeedback: isCorrect });
  }

  function nextQuestion() {
    if (feedback === null) return;
    const wasCorrect = feedback;
    const nextCorrect = firstPassCorrect + (!inRetry && wasCorrect ? 1 : 0);
    const nextFirstMisses = !inRetry && !wasCorrect ? [...firstPassMisses, word.id] : firstPassMisses;
    const nextRetryMisses = inRetry && !wasCorrect ? [...retryMisses, word.id] : retryMisses;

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
    <div className="mx-auto max-w-xl">
      <p className="text-sm font-medium text-violet-600">STAGE 2 · WORD PRACTICE</p>
      <h1 className="mt-3 text-2xl font-bold text-zinc-900">Choose the word that matches the meaning</h1>
      <p className="mt-2 text-sm text-zinc-500">Use the lesson word bank below, or type your answer.</p>

      <div className="mt-7 rounded-3xl border border-zinc-200 bg-white p-7 sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{inRetry ? "Review round" : "Question"} {passIndex + 1} of {passCount}</p>
        {sense?.partOfSpeech && <p className="mt-5 text-xs font-semibold uppercase tracking-wide text-zinc-400">{sense.partOfSpeech}</p>}
        <h2 className="mt-2 text-xl font-semibold text-zinc-900">{sense?.meaningEn || "Meaning not available"}</h2>
        {sense?.meaningBn && <p className="mt-2 text-sm text-zinc-500">{sense.meaningBn}</p>}

        <div className="mt-6">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Words in this round</p>
          <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-zinc-100 bg-zinc-50 p-3 sm:grid-cols-3">
            {options.map((option) => (
              <button key={option.id} type="button" disabled={feedback !== null} onClick={() => { setAnswer(option.word); onProgress({ practiceAnswer: option.word }); }} className={`rounded-lg border px-3 py-2 text-left text-sm font-medium transition disabled:cursor-not-allowed ${answer === option.word ? "border-violet-400 bg-violet-100 text-violet-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-violet-300 hover:bg-violet-50"}`}>
                {option.word}
              </button>
            ))}
          </div>
        </div>

        <input value={answer} onChange={(event) => { setAnswer(event.target.value); onProgress({ practiceAnswer: event.target.value }); }} onKeyDown={(event) => { if (event.key === "Enter" && feedback === null && answer.trim()) checkAnswer(); }} disabled={feedback !== null} placeholder="Type the matching word..." autoComplete="off" className="mt-4 w-full rounded-xl border border-zinc-200 px-4 py-3 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-zinc-50" />

        {feedback !== null && <div className={`mt-4 rounded-xl p-4 text-sm ${feedback ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}><div className="flex items-center gap-2 font-semibold">{feedback ? <FiCheck /> : <FiX />}{feedback ? "Correct!" : `The correct word is ${word.word}.`}</div></div>}
      </div>

      {feedback === null ? <button disabled={!answer.trim()} onClick={checkAnswer} className="mt-5 w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Check answer</button> : <button onClick={nextQuestion} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white">{index === questions.length - 1 ? "Finish practice" : "Next question"} <FiArrowRight /></button>}
    </div>
  );
}
