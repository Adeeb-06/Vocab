"use client";

import { FiCheckCircle, FiClock, FiTarget } from "react-icons/fi";

interface Props {
  reviewWords: string[];
  extraCareWords: string[];
  practiceCorrect: number;
  practiceTotal: number;
  clozeCorrect: number;
  clozeTotal: number;
  synonymCorrect: number;
  synonymTotal: number;
  saving: boolean;
  onFinish: () => void;
}

export default function ResultsStage({
  reviewWords,
  extraCareWords,
  practiceCorrect,
  practiceTotal,
  clozeCorrect,
  clozeTotal,
  synonymCorrect,
  synonymTotal,
  saving,
  onFinish,
}: Props) {
  const correct = practiceCorrect + synonymCorrect + clozeCorrect;
  const attempted = practiceTotal + synonymTotal + clozeTotal;
  const score = attempted ? Math.round((correct / attempted) * 100) : 0;
  const performance = [
    ["Word practice", practiceCorrect, practiceTotal],
    ["Synonyms & antonyms", synonymCorrect, synonymTotal],
    ["Cloze challenge", clozeCorrect, clozeTotal],
  ] as const;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600"><FiCheckCircle size={32} /></div>
        <p className="mt-5 text-sm font-semibold text-violet-600">LESSON COMPLETED</p>
        <h1 className="mt-2 text-3xl font-bold text-zinc-900">Good work!</h1>
        <p className="mt-2 text-sm text-zinc-500">You learned the lesson words, practiced their meanings, and completed the cloze challenge.</p>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5"><FiTarget className="text-violet-600" size={20} /><p className="mt-4 text-2xl font-bold text-zinc-900">{score}%</p><p className="mt-1 text-xs text-zinc-500">Overall accuracy</p></div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-5"><FiCheckCircle className="text-emerald-600" size={20} /><p className="mt-4 text-2xl font-bold text-zinc-900">{practiceCorrect}/{practiceTotal}</p><p className="mt-1 text-xs text-zinc-500">Word practice</p></div>
        <div className="col-span-2 rounded-2xl border border-zinc-200 bg-white p-5 sm:col-span-1"><FiClock className="text-amber-600" size={20} /><p className="mt-4 text-2xl font-bold text-zinc-900">{attempted}</p><p className="mt-1 text-xs text-zinc-500">Questions answered</p></div>
      </div>

      <div className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Your performance</h2>
        {performance.map(([label, value, total]) => (
          <div key={label} className="mt-5">
            <div className="flex justify-between text-sm"><span className="text-zinc-600">{label}</span><span className="font-medium text-zinc-900">{value}/{total}</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-violet-600" style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-2xl border border-zinc-200 bg-white p-5">
        <h2 className="font-semibold text-zinc-900">Words to review</h2>
        {reviewWords.length ? <>
          <p className="mt-1 text-sm text-zinc-500">These meanings are worth practicing again.</p>
          <div className="mt-4 flex flex-wrap gap-2">{reviewWords.map((word) => <span key={word} className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800">{word}</span>)}</div>
        </> : <p className="mt-1 text-sm text-zinc-500">You answered every word practice question correctly.</p>}
      </div>

      <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-5">
        <h2 className="font-semibold text-amber-950">Needs extra care</h2>
        {extraCareWords.length ? <>
          <p className="mt-1 text-sm text-amber-900">You missed both cloze questions for these words. Give them another look:</p>
          <div className="mt-4 flex flex-wrap gap-2">{extraCareWords.map((word) => <span key={word} className="rounded-full border border-amber-200 bg-white px-3 py-1.5 text-sm font-semibold text-amber-900">{word}</span>)}</div>
        </> : <p className="mt-1 text-sm text-amber-900">No words were missed on both cloze questions.</p>}
      </div>

      <button onClick={onFinish} disabled={saving} className="mt-6 w-full rounded-xl bg-violet-600 px-5 py-3.5 font-semibold text-white hover:bg-violet-700 disabled:opacity-50">{saving ? "Saving your progress..." : "Complete lesson"}</button>
    </div>
  );
}
