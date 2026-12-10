export const BOX_INTERVAL_DAYS: Record<number, number> = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
};

export interface ClozePairProgression {
  box: number;
  intervalDays: number;
  isMastered: boolean;
  updateReason: "RESET_TO_BOX_0" | "ADVANCED" | "MASTERED";
}

/** Apply the learner's result for the two-cloze review pair for one word. */
export function progressAfterClozePair(
  currentBox: number,
  correctAnswers: number
): ClozePairProgression {
  if (correctAnswers <= 0) {
    return {
      box: 0,
      intervalDays: BOX_INTERVAL_DAYS[0],
      isMastered: false,
      updateReason: "RESET_TO_BOX_0",
    };
  }

  if (currentBox >= 5) {
    return {
      // Box 6 is the persisted mastered marker; Box 5 is the final due review.
      box: 6,
      intervalDays: BOX_INTERVAL_DAYS[5],
      isMastered: true,
      updateReason: "MASTERED",
    };
  }

  const nextBox = Math.min(Math.max(currentBox, 0) + 1, 5);
  return {
    box: nextBox,
    intervalDays: BOX_INTERVAL_DAYS[nextBox],
    isMastered: false,
    updateReason: "ADVANCED",
  };
}
