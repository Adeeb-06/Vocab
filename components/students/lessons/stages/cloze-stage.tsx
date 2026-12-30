"use client";

import { useEffect, useMemo, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiCheckCircle, FiEye, FiEyeOff, FiRefreshCw } from "react-icons/fi";
import type { LessonResumeState, LessonWord } from "@/lib/student/lesson-detail";
import type { LessonClozeAssessmentResult, LessonClozeSubmission } from "@/lib/student/lesson-detail";
import { CLOZE_CHOICE_PATTERNS } from "@/lib/student/cloze-question-utils";
import { playAnswerSound } from "@/lib/student/answer-sound";

interface Props {
  shuffleKey: string;
  words: LessonWord[];
  submitAnswers: (answers: LessonClozeSubmission[]) => Promise<LessonClozeAssessmentResult>;
  onRestart?: () => Promise<void>;
  showRestartButton?: boolean;
  showQuestionProgress?: boolean;
  stageLabel?: string;
  heading?: string;
  instructions?: string;
  summaryTitle?: string;
  continueLabel?: string;
  initialState: Pick<LessonResumeState, "clozeIndex" | "clozeAnswers" | "clozeAnswer" | "clozeResult" | "clozeWordListUses">;
  onProgress: (patch: Partial<LessonResumeState>) => void;
  onComplete: (correct: number, total: number) => void;
  onStepProgress?: (progress: { current: number; total: number; context?: string }) => void;
}

interface AnswerResult {
  id: string;
  prompt: string;
  answer: string;
  correctAnswer: string;
  explanation: string | null;
  isCorrect: boolean;
}

function displayPrompt(prompt: string) {
  return prompt.replace(/{{\s*(?:blank|answer|word)\s*}}|\[\s*(?:blank|answer|word)\s*\]|<\s*(?:blank|answer|word)\s*>|_{2,}/gi, "____");
}

export default function ClozeStage({ shuffleKey, words, submitAnswers, initialState, onProgress, onRestart, showRestartButton = true, showQuestionProgress = false, stageLabel = "STAGE 4 · CLOZE CHALLENGE", heading = "Complete the sentence", instructions = "Answer each question. Your answers will be checked together when you submit the full cloze assessment.", summaryTitle = "CLOZE CHALLENGE COMPLETE", continueLabel = "Continue to lesson results", onComplete, onStepProgress }: Props) {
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
  const [answers, setAnswers] = useState<AnswerResult[]>(initialState.clozeAnswers);
  const [showSummary, setShowSummary] = useState(() => questions.length > 0 && initialState.clozeIndex >= questions.length);
  const [submitting, setSubmitting] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState("");
  const [restartError, setRestartError] = useState("");
  const [wordListUses, setWordListUses] = useState(() => Math.min(Math.max(initialState.clozeWordListUses, 0), 5));
  const [showWordList, setShowWordList] = useState(false);

  useEffect(() => {
    onStepProgress?.({ current: Math.min(index + 1, Math.max(questions.length, 1)), total: Math.max(questions.length, 1), context: "Question" });
  }, [index, onStepProgress, questions.length]);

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

  async function saveAnswer() {
    const question = questions[index];
    const submittedAnswer = answer.trim();
    if (!question || !submittedAnswer || submitting) return;

    setError("");
    const answerResult: AnswerResult = {
      id: question.id,
      prompt: question.prompt,
      answer: submittedAnswer,
      correctAnswer: "",
      explanation: null,
      isCorrect: false,
    };
    setShowWordList(false);
    const completedAnswers = [...answers];
    completedAnswers[index] = answerResult;

    if (index === questions.length - 1) {
      if (completedAnswers.length !== questions.length || completedAnswers.some((item) => !item?.answer.trim())) {
        setError("Answer each question before submitting.");
        return;
      }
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

        // Cloze answers are graded together on the server at submission.
        playAnswerSound(checkedAnswers.every((item) => item.isCorrect));

        setAnswers(checkedAnswers);
        setShowSummary(true);
        setIndex(questions.length);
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
    const nextIndex = index + 1;
    const nextAnswer = completedAnswers[nextIndex]?.answer ?? "";
    setAnswer(nextAnswer);
    setError("");
    setIndex(nextIndex);
    onProgress({ clozeIndex: nextIndex, clozeAnswers: completedAnswers, clozeAnswer: nextAnswer, clozeResult: null });
  }

  function previousQuestion() {
    if (index <= 0 || submitting || restarting) return;

    const currentQuestion = questions[index];
    const nextAnswers = [...answers];
    if (currentQuestion && answer.trim()) {
      nextAnswers[index] = {
        id: currentQuestion.id,
        prompt: currentQuestion.prompt,
        answer: answer.trim(),
        correctAnswer: "",
        explanation: null,
        isCorrect: false,
      };
    }

    const previousIndex = index - 1;
    const previousAnswer = nextAnswers[previousIndex]?.answer ?? "";
    setAnswers(nextAnswers);
    setIndex(previousIndex);
    setAnswer(previousAnswer);
    setError("");
    onProgress({ clozeIndex: previousIndex, clozeAnswers: nextAnswers, clozeAnswer: previousAnswer, clozeResult: null });
  }

  if (!questions.length) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card px-6 py-10 text-center sm:px-9">
        <p className="text-xs font-bold tracking-[0.13em] text-primary">{stageLabel}</p>
        <h2 className="mt-3 text-xl font-bold text-foreground">No cloze questions available yet</h2>
        <p className="mt-2 text-sm leading-6 text-muted">There are no verified cloze questions for this lesson. You can continue to your lesson results.</p>
        <button onClick={() => onComplete(0, 0)} className="mt-6 min-h-12 rounded-xl bg-primary px-5 text-sm font-bold text-white">Continue</button>
      </div>
    );
  }

  if (showSummary) {
    const correct = answers.filter((item) => item.isCorrect).length;
    const percentage = Math.round((correct / questions.length) * 100);

    return (
      <div className="mx-auto max-w-2xl">
        <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-9">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-soft-green text-primary"><FiCheckCircle size={28} /></div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <p className="text-xs font-bold tracking-[0.13em] text-primary">{summaryTitle}</p>
            {showRestartButton && <button
              type="button"
              onClick={restartFromStageOne}
              disabled={restarting}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-muted hover:bg-background disabled:opacity-50"
            >
              <FiRefreshCw size={13} />
              {restarting ? "Saving restart..." : "Start from Stage 1"}
            </button>}
          </div>
          {restartError && <p role="alert" className="mt-2 text-sm text-error">{restartError}</p>}
          <h1 className="mt-2 text-2xl font-bold text-foreground sm:text-3xl">{correct} of {questions.length} correct</h1>
          <p className="mt-2 text-sm text-muted">Your cloze score is {percentage}%.</p>
        </div>

        <div className="mt-4 rounded-3xl border border-border bg-card p-4 sm:mt-5 sm:p-6">
          <h2 className="font-bold text-foreground">Answer review</h2>
          <div className="mt-4 space-y-2.5">
            {answers.map((item, itemIndex) => (
              <div key={item.id} style={item.isCorrect ? { animationDelay: `${Math.min(itemIndex, 5) * 55}ms` } : undefined} className={`rounded-xl border p-4 text-sm ${item.isCorrect ? "animate-answer-correct border-primary/15 bg-soft-green/60" : "border-error/20 bg-error/10"}`}>
                <p className="font-semibold leading-6 text-foreground">{itemIndex + 1}. {displayPrompt(item.prompt)}</p>
                <p className="mt-2 text-muted">Your answer: <span className="font-semibold text-foreground">{item.answer}</span></p>
                {!item.isCorrect && <p className="mt-1 text-muted">Correct answer: <span className="font-semibold text-primary">{item.correctAnswer}</span></p>}
                {item.explanation && <p className="mt-2 leading-6 text-muted">{item.explanation}</p>}
              </div>
            ))}
          </div>
        </div>

        <button onClick={() => onComplete(correct, questions.length)} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 sm:mt-5">{continueLabel} <FiArrowRight /></button>
      </div>
    );
  }

  const question = questions[index];
  const questionOptions = question.options ?? [];
  const hasChoices = CLOZE_CHOICE_PATTERNS.has(question.pattern) && questionOptions.length >= 2;

  function toggleWordList() {
    if (showWordList) {
      setShowWordList(false);
      return;
    }
    if (wordListUses >= 5) return;
    const nextUses = wordListUses + 1;
    setWordListUses(nextUses);
    setShowWordList(true);
    onProgress({ clozeWordListUses: nextUses });
  }

  const patternNames: Record<string, string> = {
    meaning_blank: "Meaning",
    synonym_blank: "Synonym",
    first_letter: "First letter",
    sentence_blank: "Sentence",
    collocation_blank: "Collocation",
    multiple_choice: "Choose the answer",
  };
  return (
    <div className={`mx-auto w-full pb-2 ${hasChoices ? "max-w-3xl" : "max-w-5xl"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {showRestartButton && <button type="button" onClick={restartFromStageOne} disabled={restarting || submitting} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-muted transition hover:bg-background disabled:opacity-50"><FiRefreshCw size={13} aria-hidden="true" />{restarting ? "Saving restart..." : "Start from Stage 1"}</button>}
      </div>
      {restartError && <p role="alert" className="mt-2 text-sm text-error">{restartError}</p>}
      <div className="mt-3 sm:mt-4"><h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">{heading}</h1><p className="mt-1 max-w-2xl text-sm leading-6 text-muted">{instructions}</p></div>

      {showQuestionProgress && <div className="mt-4 rounded-xl border border-border bg-card px-3.5 py-3 sm:mt-5 sm:px-4" role="group" aria-label={`Question ${index + 1} of ${questions.length}; ${questions.length - index - 1} remaining`}>
        <div className="mb-2 flex items-center justify-between gap-3 text-xs"><span className="font-bold tabular-nums text-foreground">Question {index + 1} <span className="font-medium text-muted">of {questions.length}</span></span><span className="font-medium tabular-nums text-muted">{questions.length - index - 1} left</span></div>
        <div className="h-1.5 overflow-hidden rounded-full bg-soft-green" role="progressbar" aria-label="Active Recall cloze progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + 1} aria-valuetext={`Question ${index + 1} of ${questions.length}`}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${((index + 1) / questions.length) * 100}%` }} />
        </div>
      </div>}

      <div className={`mt-5 grid items-start gap-4 sm:mt-6 sm:gap-5 ${hasChoices ? "" : "lg:grid-cols-[minmax(0,1fr)_18rem]"}`}>
        <div className="min-w-0">
          <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-[0_12px_40px_-28px_var(--primary)]">
            <div className="flex items-center justify-between gap-3 border-b border-border bg-sage/50 px-5 py-3.5 sm:px-7"><span className="text-xs font-semibold text-muted">Fill in the blank</span><span className="rounded-full bg-card px-2.5 py-1 text-[0.68rem] font-bold capitalize text-primary">{patternNames[question.pattern] ?? question.pattern.replaceAll("_", " ")}</span></div>
            <div className="p-5 sm:p-7">
              <p className="break-words text-lg font-semibold leading-8 text-foreground sm:text-xl sm:leading-9">{displayPrompt(question.prompt)}</p>
              {!hasChoices && question.hint && <p role="note" className="mt-4 rounded-xl border border-border bg-soft-orange/45 px-4 py-3 text-sm leading-6 text-foreground"><span className="font-bold text-primary">Hint</span><span className="px-2 text-muted">·</span>{question.hint}</p>}
              {hasChoices ? (
                <div role="group" aria-label="Answer choices" className="mt-5 grid gap-2.5 sm:grid-cols-2 sm:gap-3">
                  {questionOptions.map((option, optionIndex) => {
                    const selected = answer === option;
                    return <button key={`${question.id}-${option}`} type="button" aria-pressed={selected} disabled={submitting || restarting} onClick={() => { setAnswer(option); onProgress({ clozeAnswer: option, clozeResult: null }); }} className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${selected ? "border-primary bg-sage text-primary ring-1 ring-primary/15" : "border-border bg-card text-foreground hover:border-primary/30 hover:bg-background"} disabled:cursor-not-allowed`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${selected ? "bg-primary text-white" : "bg-background text-muted"}`}>{String.fromCharCode(65 + optionIndex)}</span><span className="min-w-0 break-words">{option}</span></button>;
                  })}
                </div>
              ) : (
                <div className="mt-5"><label htmlFor="cloze-answer" className="mb-2 block text-sm font-semibold text-foreground">Your answer</label><input id="cloze-answer" value={answer} onChange={(event) => { setAnswer(event.target.value); onProgress({ clozeAnswer: event.target.value, clozeResult: null }); }} onKeyDown={(event) => { if (event.key === "Enter" && answer.trim() && !submitting && !restarting) saveAnswer(); }} disabled={submitting || restarting} placeholder="Type the missing word" autoComplete="off" className="min-h-12 w-full rounded-xl border border-border bg-card px-4 text-base text-foreground outline-none transition placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:bg-background" /></div>
              )}
              {error && <p role="alert" className="mt-4 rounded-xl border border-error/20 bg-error/10 px-4 py-3 text-sm leading-6 text-error">{error}</p>}
            </div>
          </section>

      <div className={`mt-3 grid gap-2 sm:mt-4 ${index > 0 ? "grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : "grid-cols-1"}`}>
        {index > 0 && <button type="button" onClick={previousQuestion} disabled={submitting || restarting} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-bold text-foreground transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-50"><FiArrowLeft aria-hidden="true" />Previous</button>}
        <button type="button" onClick={() => void saveAnswer()} disabled={!answer.trim() || submitting || restarting} aria-live="polite" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40">{submitting ? "Checking answers..." : index === questions.length - 1 ? "Submit answers" : "Next question"}<FiArrowRight aria-hidden="true" /></button>
      </div>
        </div>

        {!hasChoices && <aside className="rounded-2xl border border-border bg-card p-4 sm:p-5" aria-label="Lesson word list">
          <div className="flex items-center justify-between gap-3"><div><h2 className="font-bold text-foreground">Lesson words</h2><p className="mt-1 text-xs text-muted">A reminder, when you need it · {5 - wordListUses} reveals left</p></div><button type="button" onClick={toggleWordList} disabled={!showWordList && wordListUses >= 5} aria-expanded={showWordList} aria-controls="cloze-lesson-word-list" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-sage px-3 text-xs font-bold text-primary disabled:cursor-not-allowed disabled:opacity-50">{showWordList ? <><FiEyeOff aria-hidden="true" /> Hide</> : <><FiEye aria-hidden="true" /> Reveal</>}</button></div>
          <ol id="cloze-lesson-word-list" hidden={!showWordList} className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-border pt-4 text-sm text-foreground sm:grid-cols-3 lg:grid-cols-1">{words.map((word, wordIndex) => <li key={word.id} className="min-w-0 truncate"><span className="mr-1.5 text-xs tabular-nums text-muted">{String(wordIndex + 1).padStart(2, "0")}</span>{word.word}</li>)}</ol>
          {!showWordList && <p className="mt-4 text-sm leading-6 text-muted">Try recalling it first. The word list is here if you get stuck.</p>}
        </aside>}
      </div>
    </div>
  );
}
