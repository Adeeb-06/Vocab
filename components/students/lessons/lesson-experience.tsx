"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { FiAlertCircle, FiArrowLeft, FiRefreshCw } from "react-icons/fi";

import { useStudentLesson } from "@/hooks/students/use-lesson-detail";

import {
  completeStudentLesson,
  createLessonResumeState,
  saveStudentLessonState,
  submitLessonClozeAssessment,
  startStudentLesson,
  type LessonResumeState,
} from "@/lib/student/lesson-detail";

import LearningStage from "./stages/learning-stage";
import PracticeStage from "./stages/practice-stage";
import ClozeStage from "./stages/cloze-stage";
import SynonymAntonymStage from "./stages/synonym-antonym-stage";
import ResultsStage from "./stages/results-stage";

interface Props {
  lessonId: string;
}

const stages = [
  "Learning",
  "Practice",
  "Synonyms & antonyms",
  "Cloze",
  "Results",
];

export default function LessonExperience({ lessonId }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error, refetch } =
    useStudentLesson(lessonId);

  const [localResumeState, setLocalResumeState] = useState<{ lessonId: string; state: LessonResumeState } | null>(null);
  const resumeStateRef = useRef<LessonResumeState>(createLessonResumeState());
  const localStateLessonId = useRef<string | null>(null);
  const progressSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const progressSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const [progressSaveError, setProgressSaveError] = useState("");

  const [starting, setStarting] = useState(true);
  const [startError, setStartError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  const lesson = data?.lesson;

  useEffect(() => {
    let cancelled = false;

    async function start() {
      try {
        await startStudentLesson(lessonId);
        await queryClient.invalidateQueries({
          queryKey: ["student", "lesson", lessonId],
          exact: true,
        });
      } catch (error) {
        if (!cancelled) {
          setStartError(
            error instanceof Error ? error.message : "Could not start lesson."
          );
        }
      } finally {
        if (!cancelled) setStarting(false);
      }
    }

    start();

    return () => {
      cancelled = true;
    };
  }, [lessonId, queryClient]);

  const words = useMemo(
    () => lesson?.items.map((item) => item.word) ?? [],
    [lesson]
  );

  const wordBatches = useMemo(() => {
    const batches: (typeof words)[] = [];
    for (let offset = 0; offset < words.length; offset += 5) {
      batches.push(words.slice(offset, offset + 5));
    }
    return batches;
  }, [words]);

  const clozeQuestionCount = useMemo(
    () => words.reduce((total, word) => total + word.clozes.length, 0),
    [words]
  );

  const stored = data?.progress?.status === "IN_PROGRESS"
    ? data.progress.lessonState
    : null;
  const storedResumeState = (() => {
    const defaults = createLessonResumeState();
    if (!stored || !Number.isInteger(stored.batchIndex)) return defaults;

    const batchIndex = Math.min(
      Math.max(stored.batchIndex, 0),
      Math.max(wordBatches.length - 1, 0)
    );
    const currentBatch = wordBatches[batchIndex] ?? [];
    const isCurrentStageFlow = stored.stageFlowVersion === 2;
    const storedStage = Number.isInteger(stored.stage) ? stored.stage : 0;
    const migratedStage = isCurrentStageFlow ? storedStage : storedStage >= 2 ? storedStage + 1 : storedStage;
    const resetLegacyClozeProgress = !isCurrentStageFlow
      && (storedStage === 2 || storedStage === 3)
      && stored.clozeOrderVersion !== 3;

    return {
      ...defaults,
      ...stored,
      stage: Math.min(Math.max(resetLegacyClozeProgress ? 3 : migratedStage, 0), 4),
      stageFlowVersion: 2,
      batchIndex,
      learningIndex: Number.isInteger(stored.learningIndex) ? Math.min(Math.max(stored.learningIndex, 0), Math.max(currentBatch.length - 1, 0)) : 0,
      practiceIndex: Number.isInteger(stored.practiceIndex) ? Math.max(stored.practiceIndex, 0) : 0,
      clozeIndex: resetLegacyClozeProgress
        ? 0
        : Number.isInteger(stored.clozeIndex)
          ? Math.min(Math.max(stored.clozeIndex, 0), clozeQuestionCount)
          : 0,
      clozeWordListUses: Number.isInteger(stored.clozeWordListUses)
        ? Math.min(Math.max(stored.clozeWordListUses, 0), 3)
        : 0,
      clozeOrderVersion: 3,
      practiceRetryIds: Array.isArray(stored.practiceRetryIds) ? stored.practiceRetryIds.filter((id) => currentBatch.some((word) => word.id === id)) : [],
      practiceFirstPassMisses: Array.isArray(stored.practiceFirstPassMisses) ? stored.practiceFirstPassMisses.filter((id) => currentBatch.some((word) => word.id === id)) : [],
      practiceRetryMisses: Array.isArray(stored.practiceRetryMisses) ? stored.practiceRetryMisses.filter((id) => words.some((word) => word.id === id)) : [],
      synonymIndex: isCurrentStageFlow && Number.isInteger(stored.synonymIndex) ? Math.max(0, stored.synonymIndex) : 0,
      synonymAnswers: isCurrentStageFlow && Array.isArray(stored.synonymAnswers) ? stored.synonymAnswers : [],
      synonymAnswer: isCurrentStageFlow && typeof stored.synonymAnswer === "string" ? stored.synonymAnswer : "",
      synonymFeedback: isCurrentStageFlow && (stored.synonymFeedback === null || typeof stored.synonymFeedback === "boolean") ? stored.synonymFeedback : null,
      clozeAnswers: resetLegacyClozeProgress
        ? []
        : Array.isArray(stored.clozeAnswers)
          ? stored.clozeAnswers
          : [],
      clozeAnswer: resetLegacyClozeProgress ? "" : stored.clozeAnswer,
      clozeResult: resetLegacyClozeProgress ? null : stored.clozeResult,
    } satisfies LessonResumeState;
  })();

  const resumeState = localResumeState?.lessonId === lessonId
    ? localResumeState.state
    : storedResumeState;
  const stage = resumeState.stage;
  const practiceCorrect = resumeState.practiceCorrect;
  const reviewIds = resumeState.practiceRetryMisses;
  const clozeCorrect = resumeState.clozeAnswers.filter((answer) => answer.isCorrect).length;
  const clozeTotal = resumeState.clozeAnswers.length;
  const synonymCorrect = resumeState.synonymAnswers.filter((answer) => answer.isCorrect).length;
  const synonymTotal = resumeState.synonymAnswers.length;
  const extraCareWordIds = useMemo(() => {
    const wordIdByClozeId = new Map(
      words.flatMap((word) => word.clozes.map((cloze) => [cloze.id, word.id] as const)),
    );
    const incorrectByWord = new Map<string, number>();
    for (const answer of resumeState.clozeAnswers) {
      if (answer.isCorrect) continue;
      const wordId = wordIdByClozeId.get(answer.id);
      if (wordId) incorrectByWord.set(wordId, (incorrectByWord.get(wordId) ?? 0) + 1);
    }
    return [...incorrectByWord.entries()].filter(([, count]) => count >= 2).map(([wordId]) => wordId);
  }, [resumeState.clozeAnswers, words]);
  const currentBatch = wordBatches[resumeState.batchIndex] ?? [];

  const enqueueProgressSave = useCallback((state: LessonResumeState) => {
    progressSaveQueue.current = progressSaveQueue.current
      .catch(() => undefined)
      .then(() => saveStudentLessonState(lessonId, state))
      .then(() => setProgressSaveError(""))
      .catch((error: unknown) => {
        setProgressSaveError(
          error instanceof Error ? error.message : "Could not save your lesson progress."
        );
      });
  }, [lessonId]);

  const updateResumeState = useCallback((patch: Partial<LessonResumeState>) => {
    const base = localStateLessonId.current === lessonId
      ? resumeStateRef.current
      : storedResumeState;
    const next = { ...base, ...patch };
    resumeStateRef.current = next;
    localStateLessonId.current = lessonId;

    if (progressSaveTimer.current) clearTimeout(progressSaveTimer.current);
    progressSaveTimer.current = setTimeout(() => {
      progressSaveTimer.current = null;
      enqueueProgressSave(next);
    }, 300);

    setLocalResumeState({ lessonId, state: next });
  }, [enqueueProgressSave, lessonId, storedResumeState]);

  const flushProgressSave = useCallback(async () => {
    if (progressSaveTimer.current) {
      clearTimeout(progressSaveTimer.current);
      progressSaveTimer.current = null;
      enqueueProgressSave(resumeStateRef.current);
    }
    await progressSaveQueue.current;
  }, [enqueueProgressSave]);

  const restartLessonFromStageOne = useCallback(async () => {
    if (progressSaveTimer.current) {
      clearTimeout(progressSaveTimer.current);
      progressSaveTimer.current = null;
    }
    await progressSaveQueue.current.catch(() => undefined);

    const freshState = createLessonResumeState();
    resumeStateRef.current = freshState;
    localStateLessonId.current = lessonId;
    setLocalResumeState({ lessonId, state: freshState });
    setProgressSaveError("");

    try {
      await saveStudentLessonState(lessonId, freshState);
      await queryClient.invalidateQueries({
        queryKey: ["student", "lesson", lessonId],
        exact: true,
      });
    } catch (error) {
      setProgressSaveError(
        error instanceof Error ? error.message : "Could not save the lesson restart."
      );
      throw error;
    }
  }, [lessonId, queryClient]);

  const totalQuestions = words.length + clozeTotal;

  const answeredQuestions = practiceCorrect + clozeCorrect;

  const score = totalQuestions
    ? Math.round((answeredQuestions / totalQuestions) * 100)
    : 0;

  async function finishLesson() {
    setSaving(true);
    setSaveError("");

    try {
      await flushProgressSave();
      await completeStudentLesson(lessonId, score);

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["student", "lesson", lessonId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["student", "lessons"],
        }),
      ]);

      router.push("/dashboard/lessons");
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "Failed to save lesson progress."
      );
    } finally {
      setSaving(false);
    }
  }

  if (isLoading || starting || (!data && !isError)) {
    return (
      <div className="mx-auto max-w-2xl animate-pulse space-y-5">
        <div className="h-5 w-32 rounded bg-zinc-200" />
        <div className="h-10 w-64 rounded bg-zinc-200" />
        <div className="h-72 rounded-3xl bg-zinc-200" />
      </div>
    );
  }

  if (isError || startError || !lesson) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-red-100 bg-red-50 p-8 text-center">
        <FiAlertCircle className="mx-auto text-3xl text-red-500" />

        <h2 className="mt-3 font-semibold text-zinc-900">
          Unable to open this lesson
        </h2>

        <p className="mt-2 text-sm text-zinc-600">
          {startError ||
            (error instanceof Error ? error.message : "Lesson not found.")}
        </p>

        <button
          onClick={() => refetch()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white"
        >
          <FiRefreshCw /> Try again
        </button>
      </div>
    );
  }

  if (!words.length) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
        <h2 className="font-semibold text-zinc-900">This lesson has no words</h2>
        <Link
          href="/dashboard/lessons"
          className="mt-4 inline-block text-sm text-violet-600"
        >
          Back to lessons
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-8">
        <Link
          href="/dashboard/lessons"
          className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900"
        >
          <FiArrowLeft /> Back to lessons
        </Link>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">
              LESSON {lesson.lessonNumber}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-zinc-900 sm:text-3xl">
              {lesson.title}
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              {words.length} words · {stages[stage]}
              {stage < 2 && ` · Batch ${resumeState.batchIndex + 1} of ${wordBatches.length}`}
            </p>
          </div>

          <span className="text-sm text-zinc-500">
            Step {stage + 1} of {stages.length}
          </span>
        </div>

        <div className="mt-5 flex gap-1.5">
          {stages.map((item, index) => (
            <div
              key={item}
              className={`h-1.5 flex-1 rounded-full ${
                index <= stage ? "bg-violet-600" : "bg-zinc-200"
              }`}
            />
          ))}
        </div>
      </div>

      {stage === 0 && (
        <LearningStage
          words={currentBatch}
          initialIndex={resumeState.learningIndex}
          onProgress={(learningIndex) => updateResumeState({ learningIndex })}
          onComplete={() => {
            updateResumeState({ stage: 1 });
          }}
        />
      )}

      {stage === 1 && (
        <PracticeStage
          words={currentBatch}
          initialState={resumeState}
          onProgress={updateResumeState}
          onComplete={(correct, missedIds) => {
            const isLastBatch = resumeState.batchIndex >= wordBatches.length - 1;
            updateResumeState(isLastBatch
              ? {
                  stage: 2,
                  practiceCorrect: correct,
                  practiceRetryMisses: missedIds,
                  practiceIndex: 0,
                  practiceRetryIds: [],
                  practiceFirstPassMisses: [],
                  practiceAnswer: "",
                  practiceFeedback: null,
                }
              : {
                  stage: 0,
                  batchIndex: resumeState.batchIndex + 1,
                  learningIndex: 0,
                  practiceIndex: 0,
                  practiceRetryIds: [],
                  practiceCorrect: correct,
                  practiceFirstPassMisses: [],
                  practiceRetryMisses: missedIds,
                  practiceAnswer: "",
                  practiceFeedback: null,
                });
          }}
        />
      )}

      {stage === 2 && (
        <SynonymAntonymStage
          words={words}
          seed={lessonId}
          initialState={resumeState}
          onProgress={updateResumeState}
          onComplete={(synonymAnswers) => updateResumeState({
            stage: 3,
            synonymIndex: synonymAnswers.length,
            synonymAnswers,
            synonymAnswer: "",
            synonymFeedback: null,
          })}
        />
      )}

      {stage === 3 && (
        <ClozeStage
          shuffleKey={lessonId}
          words={words}
          submitAnswers={(answers) => submitLessonClozeAssessment(lessonId, answers)}
          initialState={resumeState}
          onProgress={updateResumeState}
          onRestart={restartLessonFromStageOne}
          onComplete={() => updateResumeState({ stage: 4 })}
        />
      )}

      {stage === 4 && (
        <>
          <ResultsStage
            reviewWords={words.filter((word) => reviewIds.includes(word.id)).map((word) => word.word)}
            extraCareWords={words.filter((word) => extraCareWordIds.includes(word.id)).map((word) => word.word)}
            practiceCorrect={practiceCorrect}
            practiceTotal={words.length}
            clozeCorrect={clozeCorrect}
            clozeTotal={clozeTotal}
            synonymCorrect={synonymCorrect}
            synonymTotal={synonymTotal}
            saving={saving}
            onFinish={finishLesson}
          />

          {saveError && (
            <p className="mt-4 text-center text-sm text-red-600">
              {saveError}
            </p>
          )}
        </>
      )}

      {progressSaveError && (
        <p role="alert" className="mt-4 text-center text-sm text-amber-700">
          Your latest lesson position could not be saved: {progressSaveError}
        </p>
      )}
    </div>
  );
}
