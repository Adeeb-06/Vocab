"use client";

import { type FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  FiArrowDown,
  FiArrowUp,
  FiBookOpen,
  FiCheck,
  FiEdit2,
  FiSave,
  FiSearch,
  FiX,
} from "react-icons/fi";

import {
  fetchAdminPrograms,
  saveAdminProgram,
  type AvailableProgramLesson,
} from "@/lib/admin/program";
import { MemoraLoader } from "@/components/ui/memora-loader";

export default function ProgramsManager() {
  const queryClient = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "programs"],
    queryFn: fetchAdminPrograms,
  });
  const [title, setTitle] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const programs = data?.programs ?? [];
  const editingProgram = programs.find((program) => program.id === editingId);
  const choices = useMemo(() => {
    const lessons = [
      ...(data?.availableLessons ?? []),
      ...(editingProgram?.lessons.map((item) => item.lesson) ?? []),
    ];
    return [...new Map(lessons.map((lesson) => [lesson.id, lesson])).values()];
  }, [data?.availableLessons, editingProgram]);
  const filteredChoices = choices.filter((lesson) =>
    `${lesson.title} ${lesson.wordList?.title ?? ""}`
      .toLocaleLowerCase()
      .includes(search.trim().toLocaleLowerCase()),
  );

  const saveMutation = useMutation({
    mutationFn: () =>
      saveAdminProgram(
        { title, lessonIds: selectedIds },
        editingId ?? undefined,
      ),
    onSuccess: async ({ message }) => {
      setNotice(message);
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["admin", "programs"] });
    },
  });

  function resetForm() {
    setTitle("");
    setSelectedIds([]);
    setEditingId(null);
    setSearch("");
    saveMutation.reset();
  }

  function beginEdit(program: (typeof programs)[number]) {
    setEditingId(program.id);
    setTitle(program.title);
    setSelectedIds((program.lessons ?? []).map((item) => item.lesson.id));
    setNotice("");
    saveMutation.reset();
  }

  function toggleLesson(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  }

  function moveLesson(index: number, direction: -1 | 1) {
    setSelectedIds((current) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    saveMutation.mutate();
  }

  const selectedLessons = selectedIds
    .map((id) => choices.find((lesson) => lesson.id === id))
    .filter((lesson): lesson is AvailableProgramLesson => Boolean(lesson));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-primary">
          Curriculum
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Learning programs
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Group published lessons into a clear sequence for students. The order
          you set becomes their lesson path.
        </p>
      </header>

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-success/20 bg-soft-green px-4 py-3 text-sm font-semibold text-success"
        >
          {notice}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-error/20 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <span>
            {error instanceof Error
              ? error.message
              : "Could not load programs."}
          </span>
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-bold underline underline-offset-2"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
        <section
          className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:rounded-3xl sm:p-6"
          aria-labelledby="program-form-title"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                {editingId ? "Update sequence" : "New sequence"}
              </p>
              <h2
                id="program-form-title"
                className="mt-1 text-lg font-bold text-foreground"
              >
                {editingId ? "Edit program" : "Create a program"}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border text-muted transition hover:bg-background"
                aria-label="Cancel editing"
              >
                <FiX />
              </button>
            )}
          </div>

          <form className="mt-5 space-y-5" onSubmit={submit}>
            <div>
              <label
                htmlFor="program-title"
                className="mb-1.5 block text-sm font-semibold text-foreground"
              >
                Program title
              </label>
              <input
                id="program-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={100}
                required
                placeholder="For example, HSC Vocabulary"
                className="min-h-12 w-full rounded-xl border border-border bg-background px-3.5 text-sm text-foreground outline-none placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/10"
              />
            </div>

            <div>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Choose lessons
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Select published lessons, then set their order.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-sage px-2.5 py-1 text-xs font-bold text-primary">
                  {selectedIds.length} selected
                </span>
              </div>

              <label htmlFor="lesson-search" className="sr-only">
                Search published lessons
              </label>
              <div className="relative mt-3">
                <FiSearch
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="lesson-search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search lessons or word lists"
                  className="min-h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/10"
                />
              </div>

              <div
                className="mt-2 max-h-72 space-y-1 overflow-y-auto rounded-xl border border-border bg-background/55 p-1.5"
                aria-label="Published lessons"
              >
                {isLoading ? (
                  <MemoraLoader size="sm" compact label="Loading published lessons" className="py-4" />
                ) : filteredChoices.length === 0 ? (
                  <p className="p-4 text-sm text-muted">
                    {choices.length
                      ? "No lessons match your search."
                      : "There are no unassigned published lessons to add."}
                  </p>
                ) : (
                  filteredChoices.map((lesson) => {
                    const checked = selectedIds.includes(lesson.id);
                    const unavailable =
                      lesson.status !== "PUBLISHED" && !checked;
                    return (
                      <label
                        key={lesson.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition ${checked ? "border-primary/25 bg-sage/70" : "border-transparent bg-card hover:border-border"} ${unavailable ? "cursor-not-allowed opacity-55" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={unavailable}
                          onChange={() => toggleLesson(lesson.id)}
                          className="h-4 w-4 shrink-0 accent-primary"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {lesson.title}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted">
                            {lesson.wordList?.title ?? "Linked lesson"} · Lesson{" "}
                            {lesson.lessonNumber}
                          </span>
                        </span>
                        {lesson.status !== "PUBLISHED" && (
                          <span className="shrink-0 rounded-full bg-error/10 px-2 py-0.5 text-[0.62rem] font-bold text-error">
                            Draft
                          </span>
                        )}
                        {checked && (
                          <FiCheck
                            className="h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {selectedLessons.length > 0 && (
              <fieldset>
                <legend className="text-sm font-semibold text-foreground">
                  Program order
                </legend>
                <ol className="mt-2 space-y-1.5">
                  {selectedLessons.map((lesson, index) => (
                    <li
                      key={lesson.id}
                      className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage text-[0.68rem] font-bold text-primary">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                        {lesson.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => moveLesson(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move ${lesson.title} up`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-background disabled:opacity-30"
                      >
                        <FiArrowUp />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveLesson(index, 1)}
                        disabled={index === selectedLessons.length - 1}
                        aria-label={`Move ${lesson.title} down`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-background disabled:opacity-30"
                      >
                        <FiArrowDown />
                      </button>
                    </li>
                  ))}
                </ol>
              </fieldset>
            )}

            {saveMutation.error && (
              <p
                role="alert"
                className="rounded-lg border border-error/20 bg-error/10 px-3 py-2.5 text-sm text-error"
              >
                {saveMutation.error.message}
              </p>
            )}
            <button
              type="submit"
              disabled={
                !title.trim() ||
                selectedIds.length === 0 ||
                saveMutation.isPending
              }
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiSave aria-hidden="true" />
              {saveMutation.isPending
                ? "Saving program…"
                : editingId
                  ? "Save changes"
                  : "Create program"}
            </button>
          </form>
        </section>

        <section
          className="space-y-3"
          aria-labelledby="existing-programs-title"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                Program library
              </p>
              <h2
                id="existing-programs-title"
                className="mt-1 text-lg font-bold text-foreground"
              >
                Existing programs
              </h2>
            </div>
            <span className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-semibold text-muted">
              {programs.length}
            </span>
          </div>
          {isLoading ? (
            <div className="h-36 animate-pulse rounded-2xl bg-soft-green" />
          ) : programs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card/60 px-5 py-8 text-center">
              <FiBookOpen className="mx-auto h-6 w-6 text-muted" />
              <p className="mt-2 text-sm font-semibold text-foreground">
                No programs yet
              </p>
              <p className="mt-1 text-xs text-muted">
                Your new programs will appear here.
              </p>
            </div>
          ) : (
            programs.map((program) => (
              <article
                key={program.id}
                className="rounded-2xl border border-border bg-card p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate font-bold text-foreground">
                      {program.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted">
                      {(program.lessons ?? []).length}{" "}
                      {(program.lessons ?? []).length === 1
                        ? "lesson"
                        : "lessons"}{" "}
                      · Ordered learning path
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => beginEdit(program)}
                    className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-semibold text-primary transition hover:bg-sage"
                  >
                    <FiEdit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                </div>
                <Link
                  href={`/admin/dashboard/programs/${program.id}/mega-exam`}
                  className="mt-3 flex min-h-11 items-center justify-between rounded-xl border border-primary/15 bg-sage/60 px-3.5 text-sm font-semibold text-primary transition hover:border-primary/30 hover:bg-sage focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <span>{program.megaExam ? "Edit mega exam" : "Create mega exam"}</span>
                  <span className="text-xs font-medium text-muted">
                    {program.megaExam ? `${program.megaExam.status === "DRAFT" ? "Draft" : "Ready"} · ${program.megaExam.questions.length} questions` : "Set questions"}
                  </span>
                </Link>
                <ol className="mt-3 space-y-1.5 border-t border-border pt-3">
                 {(program.lessons ?? []).map(({ lesson }, index) => (
                    <li
                      key={lesson.id}
                      className="flex min-w-0 items-center gap-2 text-xs"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sage text-[0.62rem] font-bold text-primary">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                        {lesson.title}
                      </span>
                      {lesson.status !== "PUBLISHED" && (
                        <span className="shrink-0 text-[0.62rem] font-semibold text-error">
                          Draft
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
