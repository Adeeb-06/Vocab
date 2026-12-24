"use client";

import { useEffect } from "react";
import { FiArrowRight, FiBookOpen, FiCheck, FiLayers } from "react-icons/fi";
import type { LessonWord } from "@/lib/student/lesson-detail";

interface Props {
  words: LessonWord[];
  title: string;
  description: string;
  eyebrow: string;
  actionLabel: string;
  onContinue: () => void;
  onStepProgress?: (progress: { current: number; total: number; context?: string }) => void;
}

export default function MeaningReview({ words, title, description, eyebrow, actionLabel, onContinue, onStepProgress }: Props) {
  useEffect(() => {
    onStepProgress?.({ current: Math.max(words.length, 1), total: Math.max(words.length, 1), context: "Review" });
  }, [onStepProgress, words.length]);

  return (
    <section aria-labelledby="meaning-review-title" className="mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-border bg-card shadow-[0_16px_44px_-36px_var(--primary)] sm:rounded-3xl">
      <div className="border-b border-border bg-sage/60 px-3.5 py-3.5 sm:px-7 sm:py-6">
        <div className="flex items-start gap-2.5 sm:gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-primary sm:h-12 sm:w-12 sm:rounded-2xl"><FiBookOpen className="h-[18px] w-[18px] sm:h-6 sm:w-6" /></span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.1em] text-primary sm:text-[0.68rem] sm:tracking-[0.12em]">{eyebrow}</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-card/80 px-2 py-0.5 text-[0.65rem] font-semibold text-muted sm:border sm:border-border sm:py-1 sm:text-[0.68rem]"><FiLayers aria-hidden="true" />{words.length} words</span>
            </div>
            <h2 id="meaning-review-title" className="mt-1 text-[1.02rem] font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{title}</h2>
            <p className="mt-1 text-[0.78rem] leading-snug text-muted sm:text-base sm:leading-relaxed">{description}</p>
          </div>
        </div>
      </div>

      <ol className="grid gap-2 p-2.5 sm:grid-cols-2 sm:gap-3 sm:p-5" aria-label="Words and meanings">
        {words.map((word, index) => {
          const sense = word.senses[0];
          return (
            <li key={word.id} className="min-w-0 rounded-xl border border-border/80 bg-background/55 px-2.5 py-2.5 sm:rounded-2xl sm:bg-background/70 sm:p-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-soft-green text-[0.65rem] font-bold tabular-nums text-primary sm:h-7 sm:w-7 sm:text-xs">{index + 1}</span>
                <h3 className="min-w-0 flex-1 break-words text-[0.9rem] font-bold leading-tight text-foreground sm:text-base">{word.word}</h3>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border/70 pt-2">
                <div className="min-w-0 pr-1">
                  <span className="block text-[0.58rem] font-bold uppercase tracking-[0.08em] text-muted sm:text-[0.64rem]">English</span>
                  <p className="mt-0.5 break-words text-[0.76rem] leading-snug text-foreground sm:text-sm">{sense?.meaningEn || "Meaning not available"}</p>
                </div>
                <div className="min-w-0 border-l border-border/70 pl-2">
                  <span className="block text-[0.58rem] font-bold text-muted sm:text-[0.64rem]">বাংলা</span>
                  <p lang="bn" className="mt-0.5 break-words text-[0.76rem] leading-snug text-foreground sm:text-sm">{sense?.meaningBn || "অর্থ দেওয়া হয়নি"}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="border-t border-border bg-card px-3 py-3 sm:flex sm:items-center sm:justify-between sm:px-6 sm:py-4">
        <p className="mb-2 flex items-center gap-1.5 text-[0.7rem] leading-snug text-muted sm:mb-0 sm:gap-2 sm:text-sm"><FiCheck aria-hidden="true" className="shrink-0 text-primary" />Take a moment to connect each word with both meanings.</p>
        <button type="button" onClick={onContinue} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white shadow-sm transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto sm:min-w-56 sm:px-5">
          {actionLabel}<FiArrowRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
