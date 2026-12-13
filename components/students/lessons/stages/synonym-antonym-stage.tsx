"use client";

import { useMemo, useState } from "react";
import { FiArrowRight, FiCheck, FiX } from "react-icons/fi";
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
  const showSummary = index >= questions.length;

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
      <div className="mx-auto max-w-2xl">
        <section className="rounded-3xl border border-zinc-200 bg-white p-7 text-center sm:p-9">
          <p className="text-sm font-semibold text-violet-600">WORD CONNECTIONS COMPLETE</p>
          <h1 className="mt-2 text-3xl font-bold text-zinc-900">{correct} of {questions.length} correct</h1>
          <p className="mt-2 text-sm text-zinc-500">This practice helps you connect lesson words by meaning. It does not change your scheduled word reviews.</p>
          {questions.length === 0 && <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">There isn’t enough synonym or antonym data for this lesson yet, so there were no questions to answer.</p>}
        </section>
        {missed.length > 0 && <section className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
          <h2 className="font-semibold text-zinc-900">Words to revisit</h2>
          <div className="mt-3 space-y-2">{missed.map((item, itemIndex) => <p key={`${item.wordId}-${item.type}-${itemIndex}`} className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950"><span className="font-semibold">{words.find((word) => word.id === item.wordId)?.word}</span> · {item.type}: <span className="font-medium">{item.correctAnswer}</span></p>)}</div>
        </section>}
        <button type="button" onClick={() => onComplete(answers)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 font-semibold text-white">Continue to cloze review <FiArrowRight /></button>
      </div>
    );
  }

  const question = questions[index];
  if (!question) return null;

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm font-medium text-violet-600">STAGE 3 · WORD CONNECTIONS</p>
      <h1 className="mt-3 text-2xl font-bold text-zinc-900">Synonyms and antonyms</h1>
      <p className="mt-2 text-sm text-zinc-500">Choose the {question.type} of the lesson word. Options come from this lesson&apos;s vocabulary.</p>
      <div className="mt-7 rounded-3xl border border-zinc-200 bg-white p-7 sm:p-9">
        <div className="flex items-center justify-between text-xs text-zinc-400"><span>Question {index + 1} of {questions.length}</span><span className="capitalize">{question.type}</span></div>
        <h2 className="mt-7 text-2xl font-bold text-zinc-900">{question.word}</h2>
        <p className="mt-1 text-sm text-zinc-500">Choose a {question.type}.</p>
        <div role="group" aria-label={`${question.type} choices for ${question.word}`} className="mt-6 grid gap-3">
          {question.options.map((option, optionIndex) => <button key={`${question.id}-${option}`} type="button" aria-pressed={answer === option} disabled={feedback !== null} onClick={() => { setAnswer(option); onProgress({ synonymAnswer: option }); }} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition ${answer === option ? "border-violet-500 bg-violet-50 text-violet-900" : "border-zinc-200 bg-white text-zinc-800 hover:border-violet-300"} disabled:cursor-default`}><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600">{String.fromCharCode(65 + optionIndex)}</span><span>{option}</span></button>)}
        </div>
        {feedback !== null && <div className={`mt-5 flex items-start gap-2 rounded-xl p-4 text-sm ${feedback ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"}`}><span className="mt-0.5">{feedback ? <FiCheck /> : <FiX />}</span><p>{feedback ? "Correct!" : <>Not quite. The correct option is <strong>{question.correctAnswer}</strong>.</>}</p></div>}
      </div>
      {feedback === null ? <button type="button" disabled={!answer} onClick={checkAnswer} className="mt-5 w-full rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Check answer</button> : <button type="button" onClick={nextQuestion} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white">{index === questions.length - 1 ? "See practice results" : "Next question"}<FiArrowRight /></button>}
    </div>
  );
}
