"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiArrowLeft, FiBookOpen, FiCheck, FiChevronDown, FiSearch, FiSave } from "react-icons/fi";
import { MemoraLoader } from "@/components/ui/memora-loader";
import { fetchAdminMegaExam, saveAdminMegaExam, type AdminMegaExamQuestion, type AdminMegaExamSetup } from "@/lib/admin/mega-exam";

function synonymKey(wordId: string) { return `${wordId}:SYNONYM`; }
function clozeKey(wordId: string, clozeId: string) { return `${wordId}:CLOZE:${clozeId}`; }
function displayPrompt(prompt: string) { return prompt.replace(/{{\s*(?:blank|answer|word)\s*}}|\[\s*(?:blank|answer|word)\s*\]|<\s*(?:blank|answer|word)\s*>|_{2,}/gi, "____"); }

export default function MegaExamEditor({ programId }: { programId: string }) {
  const query = useQuery({ queryKey: ["admin", "program-mega-exam", programId], queryFn: () => fetchAdminMegaExam(programId) });
  if (query.isPending) return <div className="mx-auto max-w-5xl rounded-3xl border border-border bg-card"><MemoraLoader label="Loading exam questions" className="py-24" /></div>;
  if (query.isError) return <section role="alert" className="mx-auto max-w-3xl rounded-3xl border border-error/20 bg-card p-6 text-center"><p className="font-bold text-error">Could not load this program’s exam setup.</p><p className="mt-1 text-sm text-muted">{query.error.message}</p><button type="button" onClick={() => query.refetch()} className="mt-4 min-h-11 rounded-xl bg-primary px-4 text-sm font-bold text-white">Try again</button></section>;
  return <MegaExamForm key={query.data.program.id} programId={programId} data={query.data} />;
}

function MegaExamForm({ programId, data }: { programId: string; data: AdminMegaExamSetup }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(() => data.exam?.title ?? `${data.program.title} · Mega Exam`);
  const [savedStatus, setSavedStatus] = useState<"DRAFT" | "READY">(() => data.exam?.status ?? "DRAFT");
  const [selected, setSelected] = useState<string[]>(() => {
    const eligibleWords = new Map(data.words.map((word) => [word.id, word]));
    return (data.exam?.questions ?? []).filter((question) => {
      const word = eligibleWords.get(question.wordId);
      return word && (question.type === "SYNONYM" ? word.hasSynonyms : word.clozes.some((cloze) => cloze.id === question.clozeId));
    }).map((question) => question.type === "SYNONYM" ? synonymKey(question.wordId) : clozeKey(question.wordId, question.clozeId ?? ""));
  });
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const save = useMutation({
    mutationFn: (status: "DRAFT" | "READY") => {
      const questions: AdminMegaExamQuestion[] = selected.map((key) => {
        const [wordId, type, clozeId] = key.split(":");
        return type === "SYNONYM"
          ? { wordId, type: "SYNONYM", clozeId: null }
          : { wordId, type: "CLOZE", clozeId: clozeId ?? "" };
      });
      return saveAdminMegaExam(programId, { title, status, questions });
    },
    onSuccess: async (data) => {
      setSavedStatus(data.exam.status);
      setNotice(`${data.message} ${data.exam.questionCount} questions saved.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin", "program-mega-exam", programId] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "programs"] }),
      ]);
    },
  });

  const filteredWords = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return data.words.filter((word) => !normalized || word.word.toLocaleLowerCase().includes(normalized));
  }, [data.words, search]);
  const synonymCount = selected.filter((key) => key.endsWith(":SYNONYM")).length;
  const clozeCount = selected.length - synonymCount;
  const coveredWords = new Set(selected.map((key) => key.split(":", 1)[0])).size;

  function toggle(key: string) {
    setNotice("");
    save.reset();
    setSelected((current) => current.includes(key) ? current.filter((item) => item !== key) : [...current, key]);
  }

  const { program, words } = data;
  return <main className="mx-auto max-w-5xl space-y-4 pb-28 sm:space-y-5">
    <Link href="/admin/dashboard/programs" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-muted transition hover:text-primary"><FiArrowLeft />Programs</Link>
    <header className="rounded-3xl border border-border bg-card p-4 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">Program assessment</p>
      <div className="mt-1 flex flex-wrap items-center gap-2"><h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{program.title} · Mega Exam</h1><span className={`rounded-full px-2.5 py-1 text-[0.68rem] font-bold ${savedStatus === "READY" ? "bg-soft-green text-primary" : "bg-soft-orange text-foreground"}`}>{savedStatus === "READY" ? "Ready" : "Draft"}</span></div>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Build a mixed exam from this program’s curriculum. Include at least one question for every program word, then choose synonym questions and the exact verified cloze questions per word.</p>
      <label className="mt-5 block max-w-xl"><span className="text-xs font-bold text-foreground">Exam title</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
    </header>

    <section aria-label="Exam question summary" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <div className="rounded-2xl border border-border bg-card p-3.5"><p className="text-xs text-muted">Program words</p><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{words.length}</p></div>
      <div className="rounded-2xl border border-border bg-card p-3.5"><p className="text-xs text-muted">Words included</p><p className="mt-1 text-xl font-bold tabular-nums text-primary">{coveredWords}</p></div>
      <div className="rounded-2xl border border-border bg-card p-3.5"><p className="text-xs text-muted">Synonym questions</p><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{synonymCount}</p></div>
      <div className="rounded-2xl border border-border bg-card p-3.5"><p className="text-xs text-muted">Cloze questions</p><p className="mt-1 text-xl font-bold tabular-nums text-foreground">{clozeCount}</p></div>
    </section>

    <section className="overflow-hidden rounded-3xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4 sm:p-5"><div><h2 className="font-bold text-foreground">Choose exam questions</h2><p className="mt-1 text-xs text-muted">{words.length} unique words across the program lessons</p></div><label className="relative w-full sm:w-64"><FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a word" className="min-h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></label></div>
      {words.length === 0 ? <div className="p-8 text-center"><FiBookOpen className="mx-auto h-7 w-7 text-muted" /><p className="mt-3 font-semibold text-foreground">This program has no lesson words yet</p><p className="mt-1 text-sm text-muted">Add words to its lessons before creating an exam.</p></div> : filteredWords.length === 0 ? <p className="p-8 text-center text-sm text-muted">No words match that search.</p> : <div className="divide-y divide-border">{filteredWords.map((word) => {
        const synonymSelected = selected.includes(synonymKey(word.id));
        const chosenClozes = word.clozes.filter((cloze) => selected.includes(clozeKey(word.id, cloze.id))).length;
        return <article key={word.id} className="p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><h3 className="break-words font-bold text-foreground">{word.word}</h3><p className="mt-0.5 text-xs text-muted">{word.clozes.length} verified cloze{word.clozes.length === 1 ? "" : "s"} available</p></div>
            <span className="shrink-0 rounded-full bg-sage px-2.5 py-1 text-xs font-bold text-primary">{Number(synonymSelected) + chosenClozes} selected</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className={`flex min-h-11 items-center gap-2.5 rounded-xl border px-3 text-sm font-semibold ${word.hasSynonyms ? "cursor-pointer border-border bg-background text-foreground" : "cursor-not-allowed border-border/70 bg-background/60 text-muted"}`}><input type="checkbox" disabled={!word.hasSynonyms} checked={synonymSelected} onChange={() => toggle(synonymKey(word.id))} className="h-4 w-4 accent-primary" /><span>Synonym question</span>{!word.hasSynonyms && <span className="ml-auto text-[0.68rem] font-normal">No synonym data</span>}</label>
            {word.clozes.length ? <details className="group rounded-xl border border-border bg-background"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold text-foreground"><span>{chosenClozes ? `${chosenClozes} cloze${chosenClozes === 1 ? "" : "s"} selected` : "Choose cloze questions"}<span className="ml-1.5 text-xs font-normal text-muted">({word.clozes.length})</span></span><FiChevronDown className="h-4 w-4 text-muted transition group-open:rotate-180" /></summary><div className="space-y-1.5 border-t border-border p-2.5">{word.clozes.map((cloze, index) => <label key={cloze.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-2 text-sm transition hover:bg-card"><input type="checkbox" checked={selected.includes(clozeKey(word.id, cloze.id))} onChange={() => toggle(clozeKey(word.id, cloze.id))} className="mt-0.5 h-4 w-4 shrink-0 accent-primary" /><span className="min-w-0"><span className="mr-1.5 rounded bg-sage px-1.5 py-0.5 text-[0.65rem] font-bold uppercase text-primary">Q{index + 1}</span><span className="text-foreground">{displayPrompt(cloze.prompt)}</span><span className="mt-1 block text-[0.65rem] font-medium text-muted">{cloze.pattern.replaceAll("_", " ")}</span></span></label>)}</div></details> : <div className="flex min-h-11 items-center rounded-xl border border-border/70 bg-background/60 px-3 text-xs text-muted">No verified cloze questions available</div>}
          </div>
        </article>;
      })}</div>}
    </section>

    {(save.error || notice || coveredWords < words.length) && <p role={save.error ? "alert" : notice ? "status" : "note"} className={`rounded-xl px-4 py-3 text-sm font-semibold ${save.error ? "border border-error/20 bg-error/10 text-error" : notice ? "border border-success/20 bg-soft-green text-success" : "border border-soft-orange bg-soft-orange/60 text-foreground"}`}>{save.error instanceof Error ? save.error.message : notice || `Draft can be saved now. Cover ${words.length - coveredWords} more word${words.length - coveredWords === 1 ? "" : "s"} before marking it ready.`}</p>}
    <div className="fixed inset-x-0 bottom-20 z-20 border-t border-border bg-card/95 px-3 py-3 backdrop-blur-xl md:bottom-0 md:left-[5.25rem] lg:left-64 sm:px-6"><div className="mx-auto flex max-w-5xl items-center justify-between gap-2"><div className="min-w-0"><p className="text-sm font-bold text-foreground">{selected.length} question{selected.length === 1 ? "" : "s"}</p><p className="text-xs text-muted">{coveredWords}/{words.length} words</p></div><div className="flex shrink-0 gap-2"><button type="button" disabled={save.isPending || !title.trim()} onClick={() => { setNotice(""); save.mutate("DRAFT"); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-foreground transition hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-50"><FiSave />Save draft</button><button type="button" disabled={save.isPending || !title.trim() || selected.length === 0 || coveredWords < words.length} onClick={() => { setNotice(""); save.mutate("READY"); }} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50">{save.isPending ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />Saving</> : <><FiCheck />Mark ready</>}</button></div></div></div>
  </main>;
}
