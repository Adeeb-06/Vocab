"use client";

import { useEffect } from "react";
import { recordStudentLearningTime } from "@/lib/student/dashboard";

/** Records visible, recently active learning time and flushes small batches. */
export function useLearningTimeTracker(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;

    let pendingSeconds = 0;
    let lastSampleAt = Date.now();
    let lastActivityAt = lastSampleAt;
    let sending = false;

    const sendTime = (keepalive = false) => {
      if (sending) return;
      const durationSeconds = Math.min(60, Math.floor(pendingSeconds));
      if (durationSeconds < 10) return;

      pendingSeconds -= durationSeconds;
      sending = true;
      void recordStudentLearningTime(durationSeconds, keepalive)
        .catch(() => {
          pendingSeconds += durationSeconds;
        })
        .finally(() => {
          sending = false;
          if (pendingSeconds >= 60) sendTime();
        });
    };

    const sampleTime = () => {
      const now = Date.now();
      const elapsedSeconds = Math.min(20, Math.max(0, (now - lastSampleAt) / 1000));
      if (document.visibilityState === "visible" && now - lastActivityAt < 120_000) {
        pendingSeconds += elapsedSeconds;
      }
      lastSampleAt = now;
      if (pendingSeconds >= 60) sendTime();
    };

    const markActivity = () => {
      lastActivityAt = Date.now();
    };
    const handleVisibility = () => {
      sampleTime();
      if (document.visibilityState === "hidden") sendTime(true);
      else markActivity();
    };

    const interval = window.setInterval(sampleTime, 15_000);
    const activityEvents = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    activityEvents.forEach((eventName) => window.addEventListener(eventName, markActivity, { passive: true }));
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handleVisibility);

    return () => {
      window.clearInterval(interval);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, markActivity));
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handleVisibility);
      sampleTime();
      sendTime(true);
    };
  }, [enabled]);
}
