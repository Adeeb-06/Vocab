"use client";

let player: HTMLAudioElement | undefined;

/** Play feedback without interrupting the answer flow if audio is unavailable. */
export function playAnswerSound(isCorrect: boolean) {
  if (typeof window === "undefined") return;
  try {
    player ??= new Audio();
    player.pause();
    player.src = isCorrect ? "/correct.mp3" : "/incorrect.mp3";
    player.currentTime = 0;
    player.volume = 0.55;
    void player.play().catch(() => undefined);
  } catch {
    // Browser playback restrictions must never block a student’s answer.
  }
}
