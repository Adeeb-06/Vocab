"use client";

import { useMemo, useState } from "react";
import { FiArrowRight, FiCheckCircle, FiEye, FiEyeOff, FiRefreshCw } from "react-icons/fi";
import type { LessonResumeState, LessonWord } from "@/lib/student/lesson-detail";
import type { LessonClozeAssessmentResult, LessonClozeSubmission } from "@/lib/student/lesson-detail";

interface Props {
  shuffleKey: string;
  words: LessonWord[];
  submitAnswers: (answers: LessonClozeSubmission[]) => Promise<LessonClozeAssessmentResult>;
  onRestart?: () => Promise<void>;
  showRestartButton?: boolean;
  stageLabel?: string;
  heading?: string;
  instructions?: string;
  summaryTitle?: string;
  continueLabel?: string;
  initialState: Pick<LessonResumeState, "clozeIndex" | "clozeAnswers" | "clozeAnswer" | "clozeResult" | "clozeWordListUses">;
  onProgress: (patch: Partial<LessonResumeState>) => void;
  onComplete: (correct: number, total: number) => void;
}

interface AnswerResult {
  id: string;
  prompt: string;
  answer: string;
  correctAnswer: string;
  explanation: string | null;
  isCorrect: boolean;
}

export default function ClozeStage({ shuffleKey, words, submitAnswers, initialState, onProgress, onRestart, showRestartButton = true, stageLabel = "STAGE 3 · CLOZE CHALLENGE", heading = "Complete the sentence", instructions = "Answer each question. Your answers will be checked together when you submit the full cloze assessment.", summaryTitle = "CLOZE CHALLENGE COMPLETE", continueLabel = "Continue to lesson results", onComplete }: Props) {
  const questions = useMemo(
    () => {
      const remaining = words
        .flatMap((word) =>
        word.clozes
          .slice(0, 2)
          .map((cloze) => ({ ...cloze, word: word.word, wordId: word.id }))
        )
        .sort((left, right) => {
        const key = (id: string) => {
          let hash = 2166136261;
          for (const character of `${shuffleKey}:${id}`) {
            hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
          }
          return hash >>> 0;
        };
        return key(left.id) - key(right.id) || left.id.localeCompare(right.id);
        });

      const mixed: typeof remaining = [];
      while (remaining.length > 0) {
        const previousWordId = mixed[mixed.length - 1]?.wordId;
        const nextIndex = previousWordId
          ? remaining.findIndex((question) => question.wordId !== previousWordId)
          : 0;
        mixed.push(remaining.splice(nextIndex < 0 ? 0 : nextIndex, 1)[0]);
      }
      return mixed;
    },
    [shuffleKey, words]
  );
  const [index, setIndex] = useState(() => Math.min(initialState.clozeIndex, questions.length));
  const [answer, setAnswer] = useState(initialState.clozeAnswer);
  const [result, setResult] = useState<AnswerResult | null>(initialState.clozeResult);
  const [answers, setAnswers] = useState<AnswerResult[]>(initialState.clozeAnswers);
  const [showSummary, setShowSummary] = useState(() => questions.length > 0 && initialState.clozeIndex >= questions.length);
  const [submitting, setSubmitting] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState("");
  const [restartError, setRestartError] = useState("");
  const [wordListUses, setWordListUses] = useState(() => Math.min(Math.max(initialState.clozeWordListUses, 0), 3));
  const [showWordList, setShowWordList] = useState(false);

  async function restartFromStageOne() {
    if (!onRestart || restarting || submitting) return;
    setRestarting(true);
    setRestartError("");
    try {
      await onRestart();
    } catch (err) {
      setRestartError(err instanceof Error ? err.message : "Could not restart the lesson.");
    } finally {
      setRestarting(false);
    }
  }

  function saveAnswer() {
    const question = questions[index];
    const submittedAnswer = answer.trim();
    if (!question || !submittedAnswer || submitting || result) return;

    setError("");
    const answerResult: AnswerResult = {
      id: question.id,
      prompt: question.prompt,
      answer: submittedAnswer,
      correctAnswer: "",
      explanation: null,
      isCorrect: false,
    };
    setResult(answerResult);
    setShowWordList(false);
    onProgress({ clozeAnswer: submittedAnswer, clozeResult: answerResult });
  }

  async function nextQuestion() {
    if (!result) return;
    const completedAnswers = [...answers, result];

    if (index === questions.length - 1) {
      setSubmitting(true);
      setError("");
      try {
        const response = await submitAnswers(
          completedAnswers.map((item) => ({
            clozeId: item.id,
            answer: item.answer,
          })),
        );
        const checkedAnswers: AnswerResult[] = response.answers.map((item) => ({
          id: item.clozeId,
          prompt: item.prompt,
          answer: item.answer,
          correctAnswer: item.correctAnswer,
          explanation: item.explanation,
          isCorrect: item.isCorrect,
        }));

        setAnswers(checkedAnswers);
        setShowSummary(true);
        setIndex(questions.length);
        setResult(null);
        setAnswer("");
        onProgress({
          clozeIndex: questions.length,
          clozeAnswers: checkedAnswers,
          clozeAnswer: "",
          clozeResult: null,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not submit the cloze assessment. Please try again.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setAnswers(completedAnswers);
    setResult(null);
    setAnswer("");
    setError("");
    setIndex((current) => current + 1);
    onProgress({ clozeIndex: index + 1, clozeAnswers: completedAnswers, clozeAnswer: "", clozeResult: null });
  }

  if (!questions.length) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <p className="text-sm font-medium text-violet-600">{stageLabel}</p>
        <h2 className="mt-3 text-xl font-bold text-zinc-900">No cloze questions available yet</h2>
        <p className="mt-2 text-sm text-zinc-500">There are no verified cloze questions for this lesson. You can continue to your lesson results.</p>
        <button onClick={() => onComplete(0, 0)} className="mt-6 rounded-xl bg-violet-600 px-5 py-3 text-white">Continue</button>
      </div>
    );
  }

  if (showSummary) {
    const correct = answers.filter((item) => item.isCorrect).length;
    const percentage = Math.round((correct / questions.length) * 100);

    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-3xl border border-zinc-200 bg-white p-7 text-center sm:p-9">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600"><FiCheckCircle size={28} /></div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <p className="text-sm font-semibold text-violet-600">{summaryTitle}</p>
            {showRestartButton && <button
              type="button"
              onClick={restartFromStageOne}
              disabled={restarting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
            >
              <FiRefreshCw size={13} />
              {restarting ? "Saving restart..." : "Start from Stage 1"}
            </button>}
          </div>
          {restartError && <p role="alert" className="mt-2 text-sm text-red-600">{restartError}</p>}
          <h1 className="mt-2 text-3xl font-bold text-zinc-900">{correct} of {questions.length} correct</h1>
          <p className="mt-2 text-zinc-500">Your cloze score is {percentage}%.</p>
        </div>

        <div className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-semibold text-zinc-900">Answer review</h2>
          <div className="mt-4 space-y-3">
            {answers.map((item, itemIndex) => (
              <div key={item.id} className={`rounded-xl p-4 text-sm ${item.isCorrect ? "bg-emerald-50" : "bg-amber-50"}`}>
                <p className="font-medium text-zinc-900">{itemIndex + 1}. {item.prompt}</p>
                <p className="mt-2 text-zinc-600">Your answer: <span className="font-medium">{item.answer}</span></p>
                {!item.isCorrect && <p className="mt-1 text-zinc-700">Correct answer: <span className="font-semibold">{item.correctAnswer}</span></p>}
                {item.explanation && <p className="mt-2 text-zinc-600">{item.explanation}</p>}
              </div>
            ))}
          </div>
        </div>

        <button onClick={() => onComplete(correct, questions.length)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 font-semibold text-white">{continueLabel} <FiArrowRight /></button>
      </div>
    );
  }

  const question = questions[index];
  const questionOptions = question.options ?? [];
  const hasChoices = ["multiple_choice", "collocation_blank", "sentence_blank"].includes(question.pattern)
    && questionOptions.length >= 2;

  function toggleWordList() {
    if (showWordList) {
      setShowWordList(false);
      return;
    }
    if (wordListUses >= 3) return;
    const nextUses = wordListUses + 1;
    setWordListUses(nextUses);
    setShowWordList(true);
    onProgress({ clozeWordListUses: nextUses });
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-medium text-violet-600">{stageLabel}</p>
        {showRestartButton && <button
          type="button"
          onClick={restartFromStageOne}
          disabled={restarting || submitting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 disabled:opacity-50"
        >
          <FiRefreshCw size={13} />
          {restarting ? "Saving restart..." : "Start from Stage 1"}
        </button>}
      </div>
      {restartError && <p role="alert" className="mt-2 text-sm text-red-600">{restartError}</p>}
      <h1 className="mt-3 text-2xl font-bold text-zinc-900">{heading}</h1>
      <p className="mt-2 text-sm text-zinc-500">{instructions}</p>

      <div className={`mt-7 grid items-start gap-5 ${hasChoices ? "" : "lg:grid-cols-[minmax(0,1fr)_17rem]"}`}>
      <div>
      <div className="rounded-3xl border border-zinc-200 bg-white p-7 sm:p-9">
        <div className="flex items-center justify-between text-xs text-zinc-400"><span>Question {index + 1} of {questions.length}</span><span>{question.pattern.replaceAll("_", " ")}</span></div>
        <p className="mt-7 text-lg font-medium leading-8 text-zinc-900">{question.prompt}</p>
        {question.pattern === "meaning_blank" && question.hint && (
          <p role="note" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span className="font-semibold">Hint:</span> {question.hint}
          </p>
        )}
        {hasChoices ? (
          <div role="group" aria-label="Answer choices" className="mt-7 grid gap-3">
            {questionOptions.map((option, optionIndex) => {
              const selected = answer === option;
              return (
                <button
                  key={`${question.id}-${option}`}
                  type="button"
                  aria-pressed={selected}
                  disabled={result !== null || submitting || restarting}
                  onClick={() => {
                    setAnswer(option);
                    onProgress({ clozeAnswer: option });
                  }}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${
                    selected
                      ? "border-violet-500 bg-violet-50 text-violet-900"
                      : "border-zinc-200 bg-white text-zinc-800 hover:border-violet-300"
                  } disabled:cursor-default`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600">
                    {String.fromCharCode(65 + optionIndex)}
                  </span>
                  <span>{option}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <input value={answer} onChange={(event) => { setAnswer(event.target.value); onProgress({ clozeAnswer: event.target.value }); }} onKeyDown={(event) => { if (event.key === "Enter" && result === null && answer.trim() && !submitting && !restarting) saveAnswer(); }} disabled={result !== null || submitting || restarting} placeholder="Your answer..." autoComplete="off" className="mt-7 w-full rounded-xl border border-zinc-200 px-4 py-3 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-zinc-50" />
        )}

        {/* {result && <div className="mt-4 rounded-xl bg-violet-50 p-4 text-sm text-violet-900">
          <p className="font-semibold">Answer saved for the final check.</p>
          <p className="mt-1">Your score and feedback will appear after you submit all questions.</p>
        </div>} */}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      </div>

      {result ? <button onClick={nextQuestion} disabled={submitting || restarting} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:cursor-wait disabled:opacity-60">{submitting ? "Checking all answers..." : index === questions.length - 1 ? "Submit all answers" : "Next question"} <FiArrowRight /></button> : <button onClick={saveAnswer} disabled={!answer.trim() || submitting || restarting} className="mt-5 w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Save answer</button>}
      </div>

      {!hasChoices && <aside className="rounded-2xl border border-violet-100 bg-violet-50/70 p-5" aria-label="Lesson word list">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-zinc-900">Lesson words</h2>
            <p className="mt-1 text-xs text-zinc-500">Words only · {3 - wordListUses} reveals left</p>
          </div>
          <button type="button" onClick={toggleWordList} disabled={!showWordList && wordListUses >= 3} aria-expanded={showWordList} aria-controls="cloze-lesson-word-list" className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-violet-800 shadow-sm disabled:cursor-not-allowed disabled:opacity-50">
            {showWordList ? <><FiEyeOff aria-hidden="true" /> Hide</> : <><FiEye aria-hidden="true" /> Show</>}
          </button>
        </div>
        <ol id="cloze-lesson-word-list" hidden={!showWordList} className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm text-zinc-800 sm:grid-cols-3 lg:grid-cols-1">
          {words.map((word, wordIndex) => <li key={word.id} className="min-w-0 truncate"><span className="mr-1.5 text-xs text-zinc-400">{wordIndex + 1}.</span>{word.word}</li>)}
        </ol>
        {!showWordList && <p className="mt-4 text-sm text-zinc-600">Reveal the word list if you need a reminder.</p>}
      </aside>}
      </div>
    </div>
  );
}
