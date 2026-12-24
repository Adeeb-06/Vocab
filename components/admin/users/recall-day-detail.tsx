"use client";

import Link from "next/link";
import { FiArrowLeft, FiCheck, FiX } from "react-icons/fi";
import { useQuery } from "@tanstack/react-query";
import { MemoraLoader } from "@/components/ui/memora-loader";
import { fetchAdminRecallDayDetail } from "@/lib/admin/users";

function dayLabel(value: string) { return new Intl.DateTimeFormat("en-BD", { dateStyle: "full", timeZone: "Asia/Dhaka" }).format(new Date(`${value}T12:00:00.000Z`)); }
export default function RecallDayDetail({ userId, dateKey }: { userId: string; dateKey: string }) {
  const query = useQuery({ queryKey: ["admin", "student", userId, "recall-day", dateKey], queryFn: () => fetchAdminRecallDayDetail(userId, dateKey) });
  if (query.isPending) return <div className="mx-auto max-w-4xl rounded-3xl border border-border bg-card"><MemoraLoader label="Loading review answers" className="py-24" /></div>;
  if (query.isError) return <section role="alert" className="mx-auto max-w-3xl rounded-3xl border border-error/20 bg-card p-6 text-center"><p className="font-bold text-error">Could not load this review day.</p><p className="mt-1 text-sm text-muted">{query.error.message}</p><button onClick={() => query.refetch()} className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white">Try again</button></section>;
  const data = query.data;
  return <main className="mx-auto max-w-4xl space-y-4 pb-6"><Link href={`/admin/dashboard/users/${userId}/recall-results`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted hover:text-primary"><FiArrowLeft />All recall results</Link>
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-card p-4 sm:p-6"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-primary">{data.student.name} · Active recall</p><h1 className="mt-1 text-xl font-bold text-foreground sm:text-2xl">{dayLabel(data.dateKey)}</h1><p className="mt-1 text-sm text-muted">{data.correctCount} correct of {data.questionCount} questions</p></div><div className="flex h-16 w-16 items-center justify-center rounded-full bg-sage text-lg font-bold tabular-nums text-primary">{data.accuracy}%</div></header>
    {data.answers.length ? <ol className="space-y-3">{data.answers.map((answer, index) => <li key={answer.id} className={`rounded-2xl border bg-card p-4 sm:rounded-3xl sm:p-5 ${answer.isCorrect ? "border-primary/20" : "border-error/20"}`}><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold text-muted">Question {index + 1} · {answer.word}</p><h2 className="mt-2 text-sm font-semibold leading-6 text-foreground sm:text-base">{answer.prompt}</h2></div><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${answer.isCorrect ? "bg-soft-green text-primary" : "bg-error/10 text-error"}`}>{answer.isCorrect ? <FiCheck /> : <FiX />}</span></div><div className="mt-3 grid gap-2 sm:grid-cols-2"><div className={`rounded-xl px-3 py-2.5 ${answer.isCorrect ? "bg-soft-green/60" : "bg-error/5"}`}><p className="text-[0.68rem] font-semibold text-muted">Student answer</p><p className={`mt-1 text-sm font-bold ${answer.isCorrect ? "text-primary" : "text-error"}`}>{answer.answer}</p></div><div className="rounded-xl bg-background px-3 py-2.5"><p className="text-[0.68rem] font-semibold text-muted">Correct answer</p><p className="mt-1 text-sm font-bold text-foreground">{answer.correctAnswer}</p></div></div>{answer.explanation && <p className="mt-3 text-sm leading-5 text-muted">{answer.explanation}</p>}</li>)}</ol> : <p className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted">No saved answers were found for this review date.</p>}
  </main>;
}
