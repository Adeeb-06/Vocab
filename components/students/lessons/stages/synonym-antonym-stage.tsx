"use client";

import { useEffect, useMemo, useState } from "react";
import { FiArrowRight, FiCheck, FiCheckCircle, FiX } from "react-icons/fi";
import type { LessonResumeState, LessonWord, RelatedWordAnswerResult } from "@/lib/student/lesson-detail";

type QuestionType = "synonym" | "antonym";
interface Question {
  id: string;
  wordId: string;
  word: string;
  type: QuestionType;
  correctAnswer: string;
  options: string[];
}

interface Props {
  words: LessonWord[];
  seed: string;
  initialState: Pick<LessonResumeState, "synonymIndex" | "synonymAnswers" | "synonymAnswer" | "synonymFeedback">;
  onProgress: (patch: Partial<LessonResumeState>) => void;
  onComplete: (answers: RelatedWordAnswerResult[]) => void;
}

function normalized(value: string) {
  return value.normalize("NFKC").trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function hash(value: string) {
  let result = 2166136261;
  for (const character of value) result = Math.imul(result ^ character.charCodeAt(0), 16777619);
  return result >>> 0;
}

function unique(values: string[]) {
  const seen = new Set<string>();
  return values.map((value) => value.trim()).filter((value) => {
    const key = normalized(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function createQuestions(words: LessonWord[], seed: string): Question[] {
  const candidates = words.map((word) => ({
    word,
    synonyms: unique(word.senses.flatMap((sense) => sense.synonyms)),
    antonyms: unique(word.senses.flatMap((sense) => sense.antonyms)),
  })).sort((left, right) => hash(`${seed}:${left.word.id}`) - hash(`${seed}:${right.word.id}`));

  let synonymCount = 0;
  let antonymCount = 0;
  return candidates.flatMap(({ word, synonyms, antonyms }) => {
    const targetTerms = unique([...synonyms, ...antonyms]);
    const otherWordTerms = unique(words
      .filter((otherWord) => otherWord.id !== word.id)
      .flatMap((otherWord) => otherWord.senses.flatMap((sense) => [...sense.synonyms, ...sense.antonyms])));
    const possibleTypes = ([
      ...(synonyms.length ? [{ type: "synonym" as const, answers: synonyms }] : []),
      ...(antonyms.length ? [{ type: "antonym" as const, answers: antonyms }] : []),
    ]).flatMap((candidate) => {
      const distractors = otherWordTerms.filter((term) => !targetTerms.some((target) => normalized(target) === normalized(term)));
      return distractors.length >= 3 ? [{ ...candidate, distractors }] : [];
    });
    if (!possibleTypes.length) return [];
    const types = possibleTypes.map((candidate) => candidate.type);
    const type = types.length === 1
      ? types[0]
      : synonymCount === antonymCount
        ? hash(`${seed}:${word.id}:type`) % 2 === 0 ? "synonym" : "antonym"
        : synonymCount < antonymCount ? "synonym" : "antonym";
    const chosen = possibleTypes.find((candidate) => candidate.type === type) ?? possibleTypes[0];
    const id = `${word.id}:${type}`;
    const correctAnswer = [...chosen.answers].sort((a, b) => hash(`${id}:${a}`) - hash(`${id}:${b}`) || a.localeCompare(b))[0];
    const options = [correctAnswer, ...[...chosen.distractors]
      .sort((a, b) => hash(`${id}:option:${a}`) - hash(`${id}:option:${b}`) || a.localeCompare(b))
      .slice(0, 3)]
      .sort((a, b) => hash(`${id}:choice:${a}`) - hash(`${id}:choice:${b}`) || a.localeCompare(b));
    if (type === "synonym") synonymCount += 1;
    else antonymCount += 1;
    return [{ id, wordId: word.id, word: word.word, type, correctAnswer, options }];
  });
}

export default function SynonymAntonymStage({ words, seed, initialState, onProgress, onComplete }: Props) {
  const questions = useMemo(() => createQuestions(words, seed), [words, seed]);
  const [index, setIndex] = useState(() => Math.min(initialState.synonymIndex, questions.length));
  const [answers, setAnswers] = useState(initialState.synonymAnswers);
  const [answer, setAnswer] = useState(initialState.synonymAnswer);
  const [feedback, setFeedback] = useState<boolean | null>(initialState.synonymFeedback);
  const [reviewWordId, setReviewWordId] = useState<string | null>(null);
  const showSummary = index >= questions.length;
  const reviewWord = words.find((word) => word.id === reviewWordId) ?? null;

  useEffect(() => {
    if (!reviewWordId) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReviewWordId(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [reviewWordId]);

  function checkAnswer() {
    const question = questions[index];
    if (!question || !answer || feedback !== null) return;
    const isCorrect = normalized(question.correctAnswer) === normalized(answer);
    setFeedback(isCorrect);
    onProgress({ synonymAnswer: answer, synonymFeedback: isCorrect });
  }

  function nextQuestion() {
    const question = questions[index];
    if (!question || feedback === null) return;
    const result: RelatedWordAnswerResult = {
      wordId: question.wordId,
      type: question.type,
      answer,
      correctAnswer: question.correctAnswer,
      isCorrect: feedback,
    };
    const completedAnswers = [...answers, result];
    const nextIndex = index + 1;
    setAnswers(completedAnswers);
    setIndex(nextIndex);
    setAnswer("");
    setFeedback(null);
    onProgress({ synonymIndex: nextIndex, synonymAnswers: completedAnswers, synonymAnswer: "", synonymFeedback: null });
  }

  if (showSummary) {
    const correct = answers.filter((item) => item.isCorrect).length;
    const missed = answers.filter((item) => !item.isCorrect);
    return (
      <div className="mx-auto w-full max-w-2xl pb-2">
        <section className="rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-9">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-soft-green text-primary"><FiCheckCircle size={28} /></span>
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.14em] text-primary">Stage 3 · Word connections</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">A little closer to mastery</h1>
          <p className="mt-2 text-base font-semibold text-primary">{correct} of {questions.length} correct</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">Matching words by meaning helps build stronger connections. This practice doesn&apos;t change your scheduled reviews.</p>
          {questions.length === 0 && <p className="mt-4 rounded-xl bg-soft-orange/60 p-4 text-sm leading-6 text-foreground">There isn’t enough synonym or antonym data for this lesson yet, so there were no questions to answer.</p>}
        </section>

        {missed.length > 0 && <section className="mt-4 rounded-3xl border border-border bg-card p-4 sm:mt-5 sm:p-6"><div className="flex items-baseline justify-between gap-3"><h2 className="font-bold text-foreground">Words to revisit</h2><span className="text-xs font-medium text-muted">{missed.length} {missed.length === 1 ? "word" : "words"}</span></div><div className="mt-3 space-y-2">{missed.map((item, itemIndex) => { const word = words.find((candidate) => candidate.id === item.wordId); return <div key={`${item.wordId}-${item.type}-${itemIndex}`} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-background px-3 py-3 text-sm"><button type="button" onClick={() => setReviewWordId(item.wordId)} className="font-bold text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary">{word?.word ?? "Review word"}</button><span className="text-muted">{item.type}</span><span className="font-semibold text-foreground">{item.correctAnswer}</span></div>; })}</div></section>}

        {reviewWord && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6">
          <button type="button" aria-label="Close word card" onClick={() => setReviewWordId(null)} className="fixed inset-0 bg-foreground/55 backdrop-blur-sm" />
          <section role="dialog" aria-modal="true" aria-labelledby="review-word-title" className="relative z-10 my-auto max-h-[min(90vh,54rem)] w-full max-w-xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl sm:p-8">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">Word card</p><h2 id="review-word-title" className="mt-2 break-words text-3xl font-bold tracking-tight text-foreground">{reviewWord.word}</h2>{reviewWord.ipa && <p className="mt-1 text-sm text-muted">{reviewWord.ipa}</p>}</div><button type="button" onClick={() => setReviewWordId(null)} aria-label="Close word card" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border text-muted hover:bg-background"><FiX /></button></div>
            {reviewWord.audioUrl && <audio controls preload="none" src={reviewWord.audioUrl} className="mt-5 w-full accent-primary" />}
            {reviewWord.senses[0] ? <div className="mt-5 border-t border-border pt-5"><span className="inline-block rounded-full bg-soft-green px-2.5 py-1 text-xs font-semibold text-primary">{reviewWord.senses[0].partOfSpeech}</span><p className="mt-3 text-lg font-semibold text-foreground">{reviewWord.senses[0].meaningEn}</p>{reviewWord.senses[0].meaningBn && <p lang="bn" className="mt-1 text-sm text-muted">{reviewWord.senses[0].meaningBn}</p>}
              {reviewWord.senses[0].examples.length > 0 && <div className="mt-5 space-y-2">{reviewWord.senses[0].examples.map((example, exampleIndex) => <p key={example.id} className="rounded-xl bg-sage/60 p-4 text-sm leading-6 text-foreground"><span className="mb-1 block text-[0.65rem] font-bold uppercase tracking-[0.12em] text-primary">Example {exampleIndex + 1}</span>{example.sentence}</p>)}</div>}
              {reviewWord.senses[0].collocations.length > 0 && <p className="mt-4 text-sm leading-6 text-muted"><span className="font-semibold text-foreground">Often used with:</span> {reviewWord.senses[0].collocations.join(", ")}</p>}
              {reviewWord.senses[0].synonyms.length > 0 && <p className="mt-3 text-sm leading-6 text-muted"><span className="font-semibold text-foreground">Similar words:</span> {reviewWord.senses[0].synonyms.join(", ")}</p>}
              {reviewWord.senses[0].antonyms.length > 0 && <p className="mt-2 text-sm leading-6 text-muted"><span className="font-semibold text-foreground">Opposites:</span> {reviewWord.senses[0].antonyms.join(", ")}</p>}
            </div> : <p className="mt-5 rounded-xl bg-soft-orange/60 p-4 text-sm text-foreground">No meaning has been added for this word yet.</p>}
          </section>
        </div>}

        <button type="button" onClick={() => onComplete(answers)} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 sm:mt-5">Continue to cloze review<FiArrowRight aria-hidden="true" /></button>
      </div>
    );
  }

  const question = questions[index];
  if (!question) return null;
  const questionProgress = ((index + 1) / questions.length) * 100;

  return (
    <div className="mx-auto w-full max-w-2xl pb-2">
      <div className="mb-5 sm:mb-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="inline-flex items-center gap-2 rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-primary"><span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />Stage 3 <span className="text-primary/50">/</span> Word connections</span><span className="text-xs font-semibold tabular-nums text-muted sm:text-sm">Question {index + 1} of {questions.length}</span></div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-soft-green" role="progressbar" aria-label="Word connection questions" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + 1}><div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${questionProgress}%` }} /></div>
      </div>

      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-[0_12px_40px_-28px_var(--primary)]">
        <div className="bg-sage/55 px-5 py-5 sm:px-8 sm:py-7"><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs font-bold uppercase tracking-[0.13em] text-primary">Find a {question.type}</span><span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${question.type === "synonym" ? "bg-soft-green text-primary" : "bg-soft-orange text-foreground"}`}>{question.type}</span></div><h1 className="mt-3 break-words text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{question.word}</h1><p className="mt-1 text-sm text-muted">Choose a word with a {question.type === "synonym" ? "similar" : "opposite"} meaning.</p></div>
        <div className="p-5 sm:p-8"><h2 className="text-sm font-bold text-foreground">Choose the best match</h2><div role="group" aria-label={`${question.type} choices for ${question.word}`} className="mt-3 grid gap-2.5 sm:grid-cols-2 sm:gap-3">{question.options.map((option, optionIndex) => { const selected = answer === option; return <button key={`${question.id}-${option}`} type="button" aria-pressed={selected} disabled={feedback !== null} onClick={() => { setAnswer(option); onProgress({ synonymAnswer: option }); }} className={`flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary disabled:cursor-not-allowed ${selected ? "border-primary bg-sage text-primary ring-1 ring-primary/15" : "border-border bg-card text-foreground hover:border-primary/30 hover:bg-background"}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${selected ? "bg-primary text-white" : "bg-background text-muted"}`}>{String.fromCharCode(65 + optionIndex)}</span><span className="min-w-0 break-words">{option}</span>{selected && <FiCheck className="ml-auto h-4 w-4 shrink-0 text-primary" aria-hidden="true" />}</button>; })}</div>
          {feedback !== null && <div role="status" aria-live="polite" className={`mt-4 flex items-start gap-3 rounded-xl p-4 text-sm ${feedback ? "bg-soft-green text-primary" : "bg-soft-orange text-foreground"}`}><span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${feedback ? "bg-primary text-white" : "bg-accent text-foreground"}`}>{feedback ? <FiCheck className="h-4 w-4" /> : <FiX className="h-4 w-4" />}</span><p>{feedback ? <strong>That’s right — nice work.</strong> : <>Not quite. The correct answer is <strong>{question.correctAnswer}</strong>.</>}</p></div>}
        </div>
      </section>
      {feedback === null ? <button type="button" disabled={!answer} onClick={checkAnswer} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40 sm:mt-5">Check answer<FiCheck className="h-4 w-4" aria-hidden="true" /></button> : <button type="button" onClick={nextQuestion} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:mt-5">{index === questions.length - 1 ? "See practice results" : "Next question"}<FiArrowRight aria-hidden="true" /></button>}
    </div>
  );
}
