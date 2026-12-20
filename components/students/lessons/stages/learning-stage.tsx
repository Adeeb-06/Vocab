"use client";

import { useEffect, useRef, useState } from "react";
import { FiArrowLeft, FiArrowRight, FiCheck, FiLoader, FiVolume2 } from "react-icons/fi";

import type { LessonWord } from "@/lib/student/lesson-detail";

interface Props {
  words: LessonWord[];
  initialIndex: number;
  onProgress: (index: number) => void;
  onComplete: () => void;
}

export default function LearningStage({ words, initialIndex, onProgress, onComplete }: Props) {
  const [index, setIndex] = useState(() =>
    words.length ? Math.min(Math.max(initialIndex, 0), words.length - 1) : 0
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => {
    audioRef.current?.pause();
    audioRef.current = null;
  }, []);

  if (!words.length) {
    return (
      <section className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-7 text-center sm:p-10">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sage text-primary"><FiCheck className="h-6 w-6" /></span>
        <h2 className="mt-4 text-xl font-bold text-foreground">You know all these words!</h2>
        <p className="mt-2 text-sm text-muted">Your next practice round is ready.</p>
        <button onClick={onComplete} className="mt-6 min-h-12 w-full rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 sm:w-auto">Continue to practice<FiArrowRight className="ml-2 inline h-4 w-4" /></button>
      </section>
    );
  }

  const word = words[index];
  const sense = word.senses[0];
  const groupNumber = Math.floor(index / 5) + 1;
  const groupEnd = Math.min(groupNumber * 5, words.length);
  const progress = ((index + 1) / words.length) * 100;

  const playAudio = async () => {
    if (!word.audioUrl) return;

    try {
      audioRef.current?.pause();
      const audio = new Audio(word.audioUrl);
      audioRef.current = audio;
      setIsLoadingAudio(true);
      setIsPlaying(false);

      audio.oncanplay = () => setIsLoadingAudio(false);
      audio.onended = () => setIsPlaying(false);
      audio.onerror = () => {
        setIsLoadingAudio(false);
        setIsPlaying(false);
        console.error("Failed to load pronunciation audio:", word.word);
      };

      await audio.play();
      setIsLoadingAudio(false);
      setIsPlaying(true);
    } catch (error) {
      setIsLoadingAudio(false);
      setIsPlaying(false);
      console.error("Audio playback error:", error);
    }
  };

  const stopAudio = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setIsPlaying(false);
    setIsLoadingAudio(false);
  };

  const goToWord = (nextIndex: number) => {
    stopAudio();
    setIndex(nextIndex);
    onProgress(nextIndex);
  };

  const finishOrContinue = () => {
    if (index + 1 === words.length) {
      stopAudio();
      onComplete();
    } else {
      goToWord(index + 1);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl pb-28 sm:pb-2">
      <div className="mb-3 sm:mb-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sage px-2.5 py-1 text-[0.7rem] font-bold text-primary sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Stage 1 <span className="text-primary/50">/</span> Learning
          </div>
          <p className="text-[0.7rem] font-semibold text-muted sm:text-sm">Group {groupNumber} of {Math.ceil(words.length / 5)}</p>
        </div>
        <div className="mt-2 flex items-center justify-end gap-4 text-[0.7rem] text-muted sm:mt-4 sm:justify-between sm:text-sm">
          <span className="hidden font-medium sm:inline">Build a feel for each word</span>
          <span className="shrink-0 font-semibold tabular-nums text-foreground">{String(index + 1).padStart(2, "0")} <span className="font-normal text-muted">/ {String(words.length).padStart(2, "0")}</span></span>
        </div>
        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-soft-green sm:mt-2.5 sm:h-1.5" role="progressbar" aria-label="Words learned" aria-valuemin={0} aria-valuemax={words.length} aria-valuenow={index + 1}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_12px_40px_-28px_var(--primary)] sm:rounded-[1.6rem]">
        <div className="px-3 pb-3 pt-3 sm:px-9 sm:pb-8 sm:pt-8">
          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-muted sm:text-[0.68rem] sm:tracking-[0.15em]">Word {String(index + 1).padStart(2, "0")}</p>
              <h1 className="mt-1 break-words text-[2rem] font-bold leading-[1.08] tracking-[-0.045em] text-primary sm:mt-2 sm:text-5xl sm:leading-tight">{word.word}</h1>
              {word.ipa && <p className="mt-1 font-mono text-xs tracking-wide text-muted sm:mt-2 sm:text-base">{word.ipa}</p>}
            </div>
            <button
              type="button"
              onClick={playAudio}
              disabled={!word.audioUrl || isLoadingAudio}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-14 sm:w-14 sm:rounded-2xl ${isPlaying ? "border-primary bg-primary text-white" : "border-border bg-background text-primary hover:border-primary/30 hover:bg-sage"} disabled:cursor-not-allowed disabled:opacity-40`}
              aria-label={`Play ${word.word} pronunciation`}
              title={word.audioUrl ? "Play pronunciation" : "Audio unavailable"}
            >
              {isLoadingAudio ? <FiLoader className="h-4 w-4 animate-spin sm:h-5 sm:w-5" aria-hidden="true" /> : <FiVolume2 className={`h-4 w-4 sm:h-5 sm:w-5 ${isPlaying ? "animate-pulse" : ""}`} aria-hidden="true" />}
            </button>
          </div>

          {sense ? (
            <div className="mt-3 border-t border-border pt-3 sm:mt-7 sm:pt-6">
              <span className="inline-flex rounded-full bg-soft-green px-2.5 py-1 text-[0.7rem] font-semibold text-primary sm:text-xs">{sense.partOfSpeech}</span>
              <h2 className="mt-2 text-[0.95rem] font-semibold leading-6 text-foreground sm:mt-3 sm:text-lg sm:leading-8">{sense.meaningEn}</h2>
              <p lang="bn" className="mt-1 text-sm leading-6 text-muted sm:text-base sm:leading-7">{sense.meaningBn}</p>

              {sense.examples.length > 0 && (
                <section aria-label="Example sentences" className="mt-3 sm:mt-6">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-primary">In a sentence</p>
                  <ol className="mt-1.5">
                    <li key={sense.examples[0].id} className="relative overflow-hidden rounded-lg bg-sage/65 px-2.5 py-2 pl-3 sm:rounded-2xl sm:p-3 sm:pl-4">
                      <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent sm:inset-y-3" />
                      <span className="text-[0.58rem] font-bold uppercase tracking-[0.1em] text-muted sm:text-[0.65rem] sm:tracking-[0.12em]">Example 1</span>
                      <p className="mt-0.5 text-[0.78rem] leading-[1.35rem] text-foreground sm:mt-1 sm:text-base sm:leading-7">{sense.examples[0].sentence}</p>
                    </li>
                  </ol>
                  {sense.examples.length > 1 && (
                    <details className="group mt-1.5 rounded-lg border border-border bg-background/70 px-2.5 sm:rounded-xl sm:px-3">
                      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-[0.72rem] font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary sm:min-h-10 sm:text-sm">
                        <span>More examples <span className="font-normal text-muted">({sense.examples.length - 1})</span></span>
                        <span aria-hidden="true" className="transition-transform group-open:rotate-180">⌄</span>
                      </summary>
                      <ol className="grid gap-1.5 pb-2 sm:gap-2 sm:pb-3">
                        {sense.examples.slice(1).map((item, offset) => (
                          <li key={item.id} className="relative overflow-hidden rounded-lg bg-sage/65 px-2.5 py-2 pl-3 sm:rounded-xl sm:p-3 sm:pl-4">
                            <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-accent sm:inset-y-3" />
                            <span className="text-[0.58rem] font-bold uppercase tracking-[0.1em] text-muted sm:text-[0.65rem] sm:tracking-[0.12em]">Example {offset + 2}</span>
                            <p className="mt-0.5 text-[0.78rem] leading-[1.35rem] text-foreground sm:mt-1 sm:text-base sm:leading-7">{item.sentence}</p>
                          </li>
                        ))}
                      </ol>
                    </details>
                  )}
                </section>
              )}

              {(sense.collocations.length > 0 || sense.synonyms.length > 0 || sense.antonyms.length > 0) && (
                <div className="mt-3 space-y-3 border-t border-border pt-3 sm:mt-5 sm:space-y-4 sm:pt-4">
                    {sense.collocations.length > 0 && <div><p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-muted sm:text-[0.65rem]">Often used with</p><div className="mt-1.5 flex flex-wrap gap-1.5 sm:mt-2 sm:gap-2">{sense.collocations.map((item) => <span key={item} className="rounded-full border border-border bg-card px-2.5 py-1 text-[0.7rem] font-medium text-foreground sm:px-3 sm:py-1.5 sm:text-xs">{item}</span>)}</div></div>}
                    {(sense.synonyms.length > 0 || sense.antonyms.length > 0) && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
                      {sense.synonyms.length > 0 && <div><p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-muted sm:text-[0.65rem]">Similar words</p><div className="mt-1.5 flex flex-wrap gap-1.5 sm:mt-2 sm:gap-2">{sense.synonyms.map((item) => <span key={item} className="rounded-full bg-background px-2.5 py-1 text-[0.7rem] font-medium text-foreground sm:px-3 sm:py-1.5 sm:text-xs">{item}</span>)}</div></div>}
                      {sense.antonyms.length > 0 && <div><p className="text-[0.62rem] font-bold uppercase tracking-[0.13em] text-muted sm:text-[0.65rem] sm:tracking-[0.13em]">Opposites</p><div className="mt-1.5 flex flex-wrap gap-1.5 sm:mt-2 sm:gap-2">{sense.antonyms.map((item) => <span key={item} className="rounded-full border border-soft-orange bg-soft-orange/45 px-2.5 py-1 text-[0.7rem] font-medium text-foreground sm:px-3 sm:py-1.5 sm:text-xs">{item}</span>)}</div></div>}
                    </div>}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-soft-orange/60 p-4 text-sm text-foreground">A definition for this word is coming soon.</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-background/65 px-3 py-1.5 sm:px-9 sm:py-4">
          <span className="text-[0.68rem] font-medium text-muted sm:text-xs">{groupEnd - index - 1} {groupEnd - index - 1 === 1 ? "word" : "words"} left in this group</span>
          <span className="shrink-0 text-[0.68rem] font-semibold text-primary sm:text-xs">{index + 1} of {words.length}</span>
        </div>
      </article>

      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 border-y border-border bg-background/95 px-3 py-2 shadow-[0_-8px_24px_rgba(20,38,28,0.08)] backdrop-blur-md sm:static sm:mt-5 sm:flex sm:justify-between sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
        <div className="mx-auto grid w-full max-w-3xl grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] gap-2 sm:mx-0 sm:flex sm:justify-between sm:gap-3">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => goToWord(index - 1)}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-3 text-[0.82rem] font-semibold text-foreground transition hover:bg-sage disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-12 sm:min-w-32 sm:gap-2 sm:px-4 sm:text-sm"
        >
          <FiArrowLeft aria-hidden="true" /> Previous
        </button>
        <button
          type="button"
          onClick={finishOrContinue}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 text-[0.82rem] font-bold text-white shadow-sm shadow-primary/15 transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-h-12 sm:min-w-44 sm:gap-2 sm:px-6 sm:text-sm"
        >
          {index + 1 === words.length ? "Finish learning" : index + 1 === groupEnd ? "Next group" : "Next word"}
          <FiArrowRight aria-hidden="true" />
        </button>
        </div>
      </div>
    </div>
  );
}
