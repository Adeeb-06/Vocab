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
    <div className="mx-auto w-full max-w-3xl pb-2">
      <div className="mb-5 sm:mb-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-sage px-3 py-1.5 text-xs font-bold text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
            Stage 1 <span className="text-primary/50">/</span> Learning
          </div>
          <p className="text-xs font-semibold text-muted sm:text-sm">Group {groupNumber} of {Math.ceil(words.length / 5)}</p>
        </div>
        <div className="mt-4 flex items-center justify-between gap-4 text-xs text-muted sm:text-sm">
          <span className="font-medium">Build a feel for each word</span>
          <span className="shrink-0 font-semibold tabular-nums text-foreground">{String(index + 1).padStart(2, "0")} <span className="font-normal text-muted">/ {String(words.length).padStart(2, "0")}</span></span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-soft-green" role="progressbar" aria-label="Words learned" aria-valuemin={0} aria-valuemax={words.length} aria-valuenow={index + 1}>
          <div className="h-full rounded-full bg-primary transition-[width] duration-300 ease-out" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <article className="overflow-hidden rounded-[1.35rem] border border-border bg-card shadow-[0_12px_40px_-28px_var(--primary)] sm:rounded-[1.6rem]">
        <div className="px-5 pb-5 pt-6 sm:px-9 sm:pb-8 sm:pt-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.15em] text-muted">Word {String(index + 1).padStart(2, "0")}</p>
              <h1 className="mt-2 break-words text-[2.55rem] font-bold leading-[1.08] tracking-[-0.045em] text-primary sm:text-5xl sm:leading-tight">{word.word}</h1>
              {word.ipa && <p className="mt-2 font-mono text-sm tracking-wide text-muted sm:text-base">{word.ipa}</p>}
            </div>
            <button
              type="button"
              onClick={playAudio}
              disabled={!word.audioUrl || isLoadingAudio}
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${isPlaying ? "border-primary bg-primary text-white" : "border-border bg-background text-primary hover:border-primary/30 hover:bg-sage"} disabled:cursor-not-allowed disabled:opacity-40 sm:h-14 sm:w-14`}
              aria-label={`Play ${word.word} pronunciation`}
              title={word.audioUrl ? "Play pronunciation" : "Audio unavailable"}
            >
              {isLoadingAudio ? <FiLoader className="h-5 w-5 animate-spin" aria-hidden="true" /> : <FiVolume2 className={`h-5 w-5 ${isPlaying ? "animate-pulse" : ""}`} aria-hidden="true" />}
            </button>
          </div>

          {sense ? (
            <div className="mt-6 border-t border-border pt-5 sm:mt-7 sm:pt-6">
              <span className="inline-flex rounded-full bg-soft-green px-2.5 py-1 text-xs font-semibold text-primary">{sense.partOfSpeech}</span>
              <h2 className="mt-3 text-base font-semibold leading-7 text-foreground sm:text-lg sm:leading-8">{sense.meaningEn}</h2>
              <p lang="bn" className="mt-1 text-[0.95rem] leading-7 text-muted sm:text-base">{sense.meaningBn}</p>

              {sense.examples.length > 0 && (
                <section aria-label="Example sentences" className="mt-5 sm:mt-6">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.14em] text-primary">In a sentence</p>
                  <ol className="mt-1 space-y-2">
                    {sense.examples.map((item, exampleIndex) => (
                      <li key={item.id} className="relative overflow-hidden rounded-2xl bg-sage/65 p-2 pl-3 sm:p-3 sm:pl-4">
                        <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-accent" />
                        <span className="text-[0.65rem] font-bold uppercase tracking-[0.12em] text-muted">Example {exampleIndex + 1}</span>
                        <p className="mt-1.5 text-sm leading-6 text-foreground sm:text-base sm:leading-7">{item.sentence}</p>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {sense.collocations.length > 0 && (
                <div className="mt-5">
                  <p className="text-[0.65rem] font-bold uppercase tracking-[0.13em] text-muted">Often used with</p>
                  <div className="mt-2 flex flex-wrap gap-2">{sense.collocations.map((item) => <span key={item} className="rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground">{item}</span>)}</div>
                </div>
              )}

              {(sense.synonyms.length > 0 || sense.antonyms.length > 0) && (
                <div className="mt-5 border-t border-border pt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {sense.synonyms.length > 0 && <div><p className="text-[0.65rem] font-bold uppercase tracking-[0.13em] text-muted">Similar words</p><div className="mt-2 flex flex-wrap gap-2">{sense.synonyms.map((item) => <span key={item} className="rounded-full bg-background px-3 py-1.5 text-xs font-medium text-foreground">{item}</span>)}</div></div>}
                    {sense.antonyms.length > 0 && <div><p className="text-[0.65rem] font-bold uppercase tracking-[0.13em] text-muted">Opposites</p><div className="mt-2 flex flex-wrap gap-2">{sense.antonyms.map((item) => <span key={item} className="rounded-full border border-soft-orange bg-soft-orange/45 px-3 py-1.5 text-xs font-medium text-foreground">{item}</span>)}</div></div>}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="mt-6 rounded-xl bg-soft-orange/60 p-4 text-sm text-foreground">A definition for this word is coming soon.</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-background/65 px-4 py-3.5 sm:px-9 sm:py-4">
          <span className="text-xs font-medium text-muted">{groupEnd - index - 1} {groupEnd - index - 1 === 1 ? "word" : "words"} left in this group</span>
          <span className="shrink-0 text-xs font-semibold text-primary">{index + 1} of {words.length}</span>
        </div>
      </article>

      <div className="mt-4 grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] gap-3 sm:mt-5 sm:flex sm:justify-between">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => goToWord(index - 1)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-sage disabled:cursor-not-allowed disabled:opacity-40 sm:min-w-32"
        >
          <FiArrowLeft aria-hidden="true" /> Previous
        </button>
        <button
          type="button"
          onClick={finishOrContinue}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-white shadow-sm shadow-primary/15 transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:min-w-44 sm:px-6"
        >
          {index + 1 === words.length ? "Finish learning" : index + 1 === groupEnd ? "Next group" : "Next word"}
          <FiArrowRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
