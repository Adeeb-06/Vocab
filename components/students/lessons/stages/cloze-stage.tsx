"use client";

import { useMemo, useState } from "react";
import { FiArrowRight, FiCheck, FiCheckCircle, FiX } from "react-icons/fi";
import type { LessonResumeState, LessonWord } from "@/lib/student/lesson-detail";
import { submitLessonCloze } from "@/lib/student/lesson-detail";

interface Props {
  lessonId: string;
  words: LessonWord[];
  initialState: Pick<LessonResumeState, "clozeIndex" | "clozeAnswers" | "clozeAnswer" | "clozeResult">;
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

export default function ClozeStage({ lessonId, words, initialState, onProgress, onComplete }: Props) {
  const questions = useMemo(
    () => words.flatMap((word) => word.clozes.map((cloze) => ({ ...cloze, word: word.word }))),
    [words]
  );
  const [index, setIndex] = useState(() => Math.min(initialState.clozeIndex, questions.length));
  const [answer, setAnswer] = useState(initialState.clozeAnswer);
  const [result, setResult] = useState<AnswerResult | null>(initialState.clozeResult);
  const [answers, setAnswers] = useState<AnswerResult[]>(initialState.clozeAnswers);
  const [showSummary, setShowSummary] = useState(() => questions.length > 0 && initialState.clozeIndex >= questions.length);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function checkAnswer() {
    const question = questions[index];
    const submittedAnswer = answer.trim();
    if (!question || !submittedAnswer || submitting || result) return;

    setSubmitting(true);
    setError("");
    try {
      const response = await submitLessonCloze(lessonId, question.id, submittedAnswer);
      const answerResult: AnswerResult = {
        id: question.id,
        prompt: question.prompt,
        answer: submittedAnswer,
        correctAnswer: response.correctAnswer,
        explanation: response.explanation ?? null,
        isCorrect: response.isCorrect,
      };
      setResult(answerResult);
      onProgress({ clozeAnswer: submittedAnswer, clozeResult: answerResult });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check your answer. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function nextQuestion() {
    if (!result) return;
    const completedAnswers = [...answers, result];
    setAnswers(completedAnswers);
    setResult(null);
    setAnswer("");
    setError("");

    if (index === questions.length - 1) {
      setShowSummary(true);
      setIndex(questions.length);
      onProgress({ clozeIndex: questions.length, clozeAnswers: completedAnswers, clozeAnswer: "", clozeResult: null });
    } else {
      setIndex((current) => current + 1);
      onProgress({ clozeIndex: index + 1, clozeAnswers: completedAnswers, clozeAnswer: "", clozeResult: null });
    }
  }

  if (!questions.length) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <p className="text-sm font-medium text-violet-600">STAGE 3 · CLOZE CHALLENGE</p>
        <h2 className="mt-3 text-xl font-bold text-zinc-900">No cloze questions available yet</h2>
        <p className="mt-2 text-sm text-zinc-500">There are no active, verified cloze questions for this lesson. You can continue to your lesson results.</p>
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
          <p className="mt-5 text-sm font-semibold text-violet-600">CLOZE CHALLENGE COMPLETE</p>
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

        <button onClick={() => onComplete(correct, questions.length)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 font-semibold text-white">Continue to lesson results <FiArrowRight /></button>
      </div>
    );
  }

  const question = questions[index];
  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm font-medium text-violet-600">STAGE 3 · CLOZE CHALLENGE</p>
      <h1 className="mt-3 text-2xl font-bold text-zinc-900">Complete the sentence</h1>
      <p className="mt-2 text-sm text-zinc-500">Use the context to fill in the missing word. Your answer is checked against the accepted answers for this question.</p>

      <div className="mt-7 rounded-3xl border border-zinc-200 bg-white p-7 sm:p-9">
        <div className="flex items-center justify-between text-xs text-zinc-400"><span>Question {index + 1} of {questions.length}</span><span>{question.pattern.replaceAll("_", " ")}</span></div>
        <p className="mt-7 text-lg font-medium leading-8 text-zinc-900">{question.prompt}</p>
        <input value={answer} onChange={(event) => { setAnswer(event.target.value); onProgress({ clozeAnswer: event.target.value }); }} onKeyDown={(event) => { if (event.key === "Enter" && result === null && answer.trim() && !submitting) checkAnswer(); }} disabled={result !== null || submitting} placeholder="Your answer..." autoComplete="off" className="mt-7 w-full rounded-xl border border-zinc-200 px-4 py-3 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-zinc-50" />

        {result && <div className={`mt-4 rounded-xl p-4 text-sm ${result.isCorrect ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
          <p className="flex items-center gap-2 font-semibold">{result.isCorrect ? <FiCheck /> : <FiX />}{result.isCorrect ? "Correct answer!" : `Not quite. The answer is ${result.correctAnswer}.`}</p>
          {result.explanation && <p className="mt-2">{result.explanation}</p>}
        </div>}
        {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
      </div>

      {result ? <button onClick={nextQuestion} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white">{index === questions.length - 1 ? "See cloze results" : "Next question"} <FiArrowRight /></button> : <button onClick={checkAnswer} disabled={!answer.trim() || submitting} className="mt-5 w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">{submitting ? "Checking answer..." : "Check answer"}</button>}
    </div>
  );
}
