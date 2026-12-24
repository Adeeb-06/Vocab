"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiArrowLeft, FiArrowRight, FiBookOpen, FiCheck, FiCheckCircle, FiClock, FiLock, FiRefreshCw, FiTarget } from "react-icons/fi";
import type { MegaExamAttemptView, MegaExamPublicQuestion, MegaExamSectionResult, StudentMegaExamResponse } from "@/lib/student/mega-exam";
import { fetchStudentMegaExam, saveStudentMegaExamDraft, startStudentMegaExam, submitStudentMegaExamSection } from "@/lib/student/mega-exam-client";

type SectionNumber = 1 | 2;
const queryKey = (programId: string) => ["student", "program-mega-exam", programId] as const;

function SectionResultCard({ result, title }: { result: MegaExamSectionResult; title: string }) {
  return <article className="rounded-2xl border border-border bg-card p-4 sm:p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-primary">{title}</p><h3 className="mt-1 text-xl font-bold tabular-nums text-foreground">{result.accuracy}% <span className="text-sm font-medium text-muted">accuracy</span></h3></div><span className="flex h-10 w-10 items-center justify-center rounded-full bg-soft-green text-primary"><FiCheckCircle aria-hidden="true" /></span></div><p className="mt-3 text-sm text-muted">{result.correctCount} correct of {result.questionCount} questions · {result.wordCount} words</p></article>;
}

function AnswerReview({ result }: { result: MegaExamSectionResult }) {
  return <details className="mt-3 rounded-xl border border-border bg-background"><summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-primary">Review answers</summary><ol className="space-y-2 border-t border-border p-3 sm:p-4">{result.answers.map((answer, index) => <li key={answer.questionId} className={`rounded-xl border p-3 ${answer.isCorrect ? "border-primary/15 bg-sage/55" : "border-error/20 bg-soft-orange/55"}`}><p className="text-xs font-bold text-muted">{index + 1}. {answer.word} · {answer.type === "CLOZE" ? "Cloze" : "Synonym"}</p><p className="mt-1 text-sm leading-5 text-foreground">{answer.prompt}</p><p className="mt-1.5 text-sm"><span className="text-muted">Your answer: </span><span className={answer.isCorrect ? "font-semibold text-primary" : "font-semibold text-error"}>{answer.selectedAnswer || "Skipped"}</span></p>{!answer.isCorrect && <p className="text-sm"><span className="text-muted">Correct: </span><span className="font-semibold text-primary">{answer.correctAnswer}</span></p>}{answer.explanation && <p className="mt-1 text-xs leading-5 text-muted">{answer.explanation}</p>}</li>)}</ol></details>;
}

function SectionQuiz({ programId, response, section, onComplete }: { programId: string; response: StudentMegaExamResponse; section: SectionNumber; onComplete: (attempt: MegaExamAttemptView) => void }) {
  const attempt = response.attempt!;
  const questions = useMemo(() => attempt.questions.filter((question) => question.section === section), [attempt.questions, section]);
  const savedDraft = section === 1 ? attempt.sectionOneDraft : attempt.sectionTwoDraft;
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(savedDraft.map((item) => [item.questionId, item.answer])));
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((item) => !savedDraft.some((answer) => answer.questionId === item.id))));
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const latestAnswers = useRef(answers);
  const current = questions[index];
  const answerList = () => Object.entries(latestAnswers.current).map(([questionId, answer]) => ({ questionId, answer }));
  const submit = useMutation({ mutationFn: () => submitStudentMegaExamSection(programId, attempt.id, section, answerList()), onSuccess: ({ attempt: updated }) => onComplete(updated), onError: (reason: Error) => setError(reason.message) });

  const persistDraft = useCallback((draft: Record<string, string>) => {
    if (timer.current) clearTimeout(timer.current);
    setSaveState("saving");
    timer.current = setTimeout(() => {
      const payload = Object.entries(draft).map(([questionId, answer]) => ({ questionId, answer }));
      saveQueue.current = saveQueue.current.catch(() => undefined).then(async () => {
        await saveStudentMegaExamDraft(programId, attempt.id, section, payload);
        setSaveState("saved");
      }).catch(() => setSaveState("error"));
    }, 450);
  }, [attempt.id, programId, section]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function choose(question: MegaExamPublicQuestion, answer: string) {
    setError("");
    setAnswers((previous) => {
      const next = { ...previous, [question.id]: answer };
      latestAnswers.current = next;
      persistDraft(next);
      return next;
    });
  }

  async function finishSection() {
    if (timer.current) clearTimeout(timer.current);
    setSaveState("saving");
    try {
      const payload = answerList();
      saveQueue.current = saveQueue.current.catch(() => undefined).then(() => saveStudentMegaExamDraft(programId, attempt.id, section, payload)).then(() => undefined);
      await saveQueue.current;
      setSaveState("saved");
      submit.mutate();
    } catch (reason) {
      setSaveState("error");
      setError(reason instanceof Error ? reason.message : "Could not save your answers. Try again.");
    }
  }

  if (!current) return <div className="rounded-2xl border border-error/20 bg-card p-5 text-sm text-error">This exam section has no questions. Please contact your teacher.</div>;
  const answeredCount = questions.filter((question) => Boolean(answers[question.id])).length;
  const percent = Math.round(((index + 1) / questions.length) * 100);

  return <section className="mx-auto w-full max-w-3xl space-y-3 sm:space-y-4" aria-labelledby="exam-section-heading">
    <div className="rounded-2xl border border-border bg-card px-3.5 py-3 sm:p-5"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="text-[0.68rem] font-bold uppercase tracking-wider text-primary">Section {section} of 2 <span className="px-1 text-border">·</span>{section === 1 ? "First half" : "Second half"}</p><h1 id="exam-section-heading" className="sr-only">{section === 1 ? "First half" : "Second half"}</h1></div><span className="shrink-0 rounded-full bg-background px-2.5 py-1 text-xs font-bold tabular-nums text-foreground">{index + 1}<span className="font-medium text-muted"> / {questions.length}</span></span></div><div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-soft-green" role="progressbar" aria-label="Section progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={index + 1}><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} /></div><div className="mt-2 flex items-center justify-between gap-2 text-[0.68rem] text-muted"><span>{answeredCount} answered</span><span className="inline-flex items-center gap-1"><FiClock aria-hidden="true" />{saveState === "saving" ? "Saving" : saveState === "error" ? "Save failed" : "Saved"}</span></div></div>
    <article className="rounded-2xl border border-border bg-card p-3.5 sm:p-7"><div className="flex items-center gap-2 text-[0.68rem] font-bold uppercase tracking-wider text-muted"><FiBookOpen className="text-primary" aria-hidden="true" />{current.type === "CLOZE" ? "Cloze question" : "Synonym question"}</div><h2 className="mt-3 text-[1.05rem] font-semibold leading-7 text-foreground sm:mt-4 sm:text-xl">{current.prompt}</h2><div className="mt-4 grid gap-2 sm:mt-5 sm:gap-2.5">{current.options.map((option, optionIndex) => { const selected = answers[current.id] === option; return <button key={`${option}-${optionIndex}`} type="button" aria-pressed={selected} onClick={() => choose(current, option)} className={`flex min-h-[3.25rem] items-center rounded-xl border px-3 py-2.5 text-left text-[0.94rem] font-medium leading-5 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-12 sm:px-3.5 sm:py-3 sm:text-sm ${selected ? "border-primary bg-sage text-primary ring-1 ring-primary/20" : "border-border bg-background text-foreground hover:border-primary/40"}`}><span className={`mr-3 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${selected ? "bg-primary text-white" : "bg-card text-muted"}`}>{selected ? <FiCheck aria-hidden="true" /> : String.fromCharCode(65 + optionIndex)}</span><span className="min-w-0 flex-1">{option}</span></button>; })}</div></article>
    {error && <p role="alert" className="rounded-xl border border-error/20 bg-soft-orange px-4 py-3 text-sm text-error">{error}</p>}
    <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-2 sm:flex sm:justify-between"><button type="button" disabled={index === 0 || submit.isPending} onClick={() => setIndex((value) => value - 1)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground disabled:opacity-45 sm:px-4"><FiArrowLeft aria-hidden="true" /> Previous</button>{index < questions.length - 1 ? <button type="button" disabled={!answers[current.id] || submit.isPending} onClick={() => setIndex((value) => value + 1)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white disabled:opacity-45 sm:px-5">Next <FiArrowRight aria-hidden="true" /></button> : <button type="button" disabled={answeredCount !== questions.length || submit.isPending || saveState === "saving"} onClick={finishSection} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white disabled:opacity-45 sm:px-5">{submit.isPending ? <FiRefreshCw className="animate-spin" aria-hidden="true" /> : <FiCheck aria-hidden="true" />}{submit.isPending ? "Submitting…" : `Finish section ${section}`}</button>}</div>
    {answeredCount < questions.length && <p className="text-center text-xs text-muted">Answer all {questions.length} questions to submit this section.</p>}
  </section>;
}

export default function ProgramMegaExam({ programId }: { programId: string }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: queryKey(programId), queryFn: () => fetchStudentMegaExam(programId), staleTime: 0 });
  const [localAttempt, setLocalAttempt] = useState<MegaExamAttemptView | null>(null);
  const [activeSection, setActiveSection] = useState<SectionNumber | null>(null);
  const start = useMutation({ mutationFn: () => startStudentMegaExam(programId), onSuccess: (data) => { queryClient.setQueryData(queryKey(programId), data); setLocalAttempt(data.attempt); } });
  const response = query.data;
  const attempt = localAttempt ?? response?.attempt ?? null;
  const content = response && attempt ? { ...response, attempt } : response;

  if (query.isLoading) return <div className="mx-auto max-w-3xl animate-pulse space-y-3" aria-label="Loading exam"><div className="h-9 w-2/3 rounded-xl bg-soft-green" /><div className="h-48 rounded-2xl bg-soft-green" /><div className="h-24 rounded-2xl bg-soft-green" /></div>;
  if (query.isError || !content) return <section className="mx-auto max-w-2xl rounded-2xl border border-error/20 bg-card p-5 text-center" role="alert"><FiAlertCircle className="mx-auto text-2xl text-error" /><h1 className="mt-3 text-xl font-bold text-foreground">Couldn&apos;t open this exam</h1><p className="mt-2 text-sm text-muted">{query.error instanceof Error ? query.error.message : "Please try again."}</p><button onClick={() => query.refetch()} className="mt-4 min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-white">Try again</button></section>;

  const onComplete = (updated: MegaExamAttemptView) => { setLocalAttempt(updated); queryClient.setQueryData<StudentMegaExamResponse>(queryKey(programId), (old) => old ? { ...old, attempt: updated } : old); };
  const firstResult = attempt?.sectionOneResult ?? null;
  const secondResult = attempt?.sectionTwoResult ?? null;
  const isTakingExam = Boolean(attempt && (!firstResult || (activeSection === 2 && !secondResult)));

  return <main className="mx-auto max-w-3xl space-y-4 pb-4 sm:space-y-5">
    <div className="flex items-center gap-2"><Link href="/dashboard/lessons" aria-label="Back to programs" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground hover:text-primary"><FiArrowLeft aria-hidden="true" /></Link>{isTakingExam ? <div className="min-w-0"><p className="truncate text-[0.65rem] font-semibold text-muted">{content.program.title}</p><h1 className="truncate text-sm font-bold text-foreground sm:text-base">{content.exam.title}</h1></div> : <p className="text-sm font-semibold text-muted">All programs</p>}</div>
    {!isTakingExam && <header className="rounded-2xl border border-border bg-card p-4 sm:p-6"><p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">{content.program.title}</p><h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{content.exam.title}</h1><p className="mt-2 text-sm leading-6 text-muted">A two-part exam across {content.exam.totalWords} words. Your answers save as you go, and each section has its own result.</p><div className="mt-4 grid grid-cols-2 gap-2 sm:max-w-md"><div className="rounded-xl bg-background p-3"><p className="text-xs text-muted">Section 1</p><p className="mt-0.5 text-sm font-bold text-foreground">{content.exam.sectionOneWordCount} words</p></div><div className="rounded-xl bg-background p-3"><p className="text-xs text-muted">Section 2</p><p className="mt-0.5 text-sm font-bold text-foreground">{content.exam.sectionTwoWordCount} words</p></div></div></header>}

    {!content.program.isUnlocked && <section className="rounded-2xl border border-border bg-card p-4 sm:p-6"><span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-background text-muted"><FiLock aria-hidden="true" /></span><h2 className="mt-3 text-lg font-bold text-foreground">Mega exam locked</h2><p className="mt-1 text-sm leading-6 text-muted">Complete every lesson in this program to unlock the two-part exam.</p><div className="mt-4 flex items-center justify-between gap-3 text-xs"><span className="font-semibold text-foreground">{content.program.lessonsCompleted} of {content.program.totalLessons} lessons complete</span><span className="font-bold tabular-nums text-primary">{content.program.totalLessons ? Math.round(content.program.lessonsCompleted / content.program.totalLessons * 100) : 0}%</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-soft-green" role="progressbar" aria-label="Program lesson completion" aria-valuemin={0} aria-valuemax={content.program.totalLessons} aria-valuenow={content.program.lessonsCompleted}><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${content.program.totalLessons ? content.program.lessonsCompleted / content.program.totalLessons * 100 : 0}%` }} /></div><Link href="/dashboard/lessons" className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 text-sm font-bold text-primary sm:w-auto">Continue lessons <FiArrowRight aria-hidden="true" /></Link></section>}

    {!attempt && content.program.isUnlocked && <section className="rounded-2xl border border-primary/20 bg-sage/60 p-5 sm:p-7"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white"><FiTarget aria-hidden="true" /></span><h2 className="mt-4 text-xl font-bold text-foreground">Ready when you are</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted">Take the first section now. When you finish, you&apos;ll see your result and can continue to the second section. You can leave and come back; your saved answers will be here.</p>{start.error && <p role="alert" className="mt-3 text-sm text-error">{start.error.message}</p>}<button type="button" disabled={start.isPending} onClick={() => start.mutate()} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 disabled:opacity-60 sm:w-auto">{start.isPending ? <FiRefreshCw className="animate-spin" aria-hidden="true" /> : null}{start.isPending ? "Preparing exam…" : "Start section 1"}<FiArrowRight aria-hidden="true" /></button></section>}

    {attempt && !firstResult && <SectionQuiz key={`${attempt.id}-1`} programId={programId} response={content} section={1} onComplete={onComplete} />}
    {attempt && firstResult && <section className="space-y-3">{(secondResult || activeSection !== 2) && <><SectionResultCard title="Section 1 result" result={firstResult} />{!secondResult && <div className="rounded-2xl border border-primary/20 bg-sage/55 p-4 sm:p-5"><h2 className="font-bold text-foreground">Section 1 complete</h2><p className="mt-1 text-sm text-muted">Your first result is saved. Continue when you&apos;re ready for the remaining {content.exam.sectionTwoWordCount} words.</p><button type="button" onClick={() => setActiveSection(2)} className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white">Start section 2 <FiArrowRight aria-hidden="true" /></button></div>}{!secondResult && <AnswerReview result={firstResult} />}</>}</section>}
    {attempt && firstResult && !secondResult && activeSection === 2 && <SectionQuiz key={`${attempt.id}-2`} programId={programId} response={content} section={2} onComplete={onComplete} />}
    {attempt && secondResult && <section className="space-y-3"><div className="rounded-2xl border border-primary/20 bg-sage/55 p-4 sm:p-5"><span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white"><FiCheckCircle aria-hidden="true" /></span><h2 className="mt-3 text-xl font-bold text-foreground">Mega exam complete</h2><p className="mt-1 text-sm text-muted">Both section results are saved to your account.</p><p className="mt-3 text-sm font-semibold text-primary">Overall accuracy: {Math.round((firstResult!.correctCount + secondResult.correctCount) / (firstResult!.questionCount + secondResult.questionCount) * 100)}%</p></div><div className="grid gap-3 sm:grid-cols-2"><SectionResultCard title="Section 1 result" result={firstResult!} /><SectionResultCard title="Section 2 result" result={secondResult} /></div><AnswerReview result={firstResult!} /><AnswerReview result={secondResult} /></section>}
  </main>;
}
