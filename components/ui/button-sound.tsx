"use client";

import { useEffect } from "react";

export default function ButtonSound() {
  useEffect(() => {
    const audio = new Audio("/btnclick.mp3");
    audio.preload = "auto";
    audio.volume = 0.12;

    function handleClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest("button, a[href], [role='button']");
      if (!control || control.matches(":disabled, [aria-disabled='true']")) return;
      // Choice buttons use aria-pressed. Only navigation gets the click sound.
      if (control.hasAttribute("aria-pressed")) return;
      const label = (control.getAttribute("aria-label") ?? control.textContent ?? "").trim();
      if (!/^(?:next\b|previous\b|correct\s*[·•]\s*next\b)/i.test(label)) return;
      try {
        audio.currentTime = 0;
        void audio.play().catch(() => undefined);
      } catch {
        // Audio playback should never interrupt navigation or form actions.
      }
    }

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      audio.pause();
    };
  }, []);

  return null;
}
