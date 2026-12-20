"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  FileText,
  ExternalLink,
} from "lucide-react";

import CreateLessonForm from "@/components/admin/lessons/CreateLessonFrom";
import type { AdminLesson, LessonOptionsResponse } from "@/lib/admin/lesson";

// ----------------------------------
// API Functions (self-contained to prevent Turbopack HMR cache issues)
// ----------------------------------

async function fetchLessons(params: {
  search?: string;
  wordListId?: string;
  status?: string;
  sortBy?: string;
} = {}): Promise<{ lessons: AdminLesson[]; total: number }> {
  const query = new URLSearchParams();

  if (params.search) query.set("search", params.search);
  if (params.wordListId && params.wordListId !== "all") {
    query.set("wordListId", params.wordListId);
  }
  if (params.status && params.status !== "all") {
    query.set("status", params.status);
  }
  if (params.sortBy) query.set("sortBy", params.sortBy);

  const response = await fetch(`/api/admin/lessons?${query.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to load lessons.");
  }

  return data;
}

async function fetchLessonOptions(): Promise<LessonOptionsResponse> {
  const response = await fetch("/api/admin/lessons/options", {
    method: "GET",
    cache: "no-store",
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to load word lists.");
  }

  return data;
}

async function updateLessonStatus(
  id: string,
  status: "DRAFT" | "PUBLISHED"
) {
  const response = await fetch("/api/admin/lessons", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id, status }),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to update lesson.");
  }

  return data;
}

async function deleteLesson(id: string) {
  const response = await fetch(`/api/admin/lessons?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Failed to delete lesson.");
  }

  return data;
}

export default function LessonsPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [selectedWordListId, setSelectedWordListId] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [expandedLessonIds, setExpandedLessonIds] = useState<Record<string, boolean>>({});
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Fetch word list options for the filter dropdown
  const { data: optionsData } = useQuery({
    queryKey: ["admin-lesson-options"],
    queryFn: () => fetchLessonOptions(),
  });

  const wordLists = optionsData?.wordLists ?? [];

  // Fetch all lessons with current filters
  const {
    data: lessonsData,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [
      "admin-lessons",
      search,
      selectedWordListId,
      selectedStatus,
      sortBy,
    ],
    queryFn: () =>
      fetchLessons({
        search: search.trim(),
        wordListId: selectedWordListId,
        status: selectedStatus,
        sortBy,
      }),
  });

  const lessons = lessonsData?.lessons ?? [];
  const totalLessons = lessonsData?.total ?? 0;

  // Toggle lesson status mutation (DRAFT <-> PUBLISHED)
  const statusMutation = useMutation({
    mutationFn: ({
      id,
      status,
    }: {
      id: string;
      status: "DRAFT" | "PUBLISHED";
    }) => updateLessonStatus(id, status),
    onSuccess: (data) => {
      setFeedbackMessage({
        type: "success",
        text: data.message || "Lesson status updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-lessons"] });
    },
    onError: (err: unknown) => {
      setFeedbackMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update lesson status.",
      });
    },
  });

  // Delete lesson mutation
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteLesson(id),
    onSuccess: (data) => {
      setFeedbackMessage({
        type: "success",
        text: data.message || "Lesson deleted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["admin-lessons"] });
      queryClient.invalidateQueries({ queryKey: ["admin-lesson-options"] });
    },
    onError: (err: unknown) => {
      setFeedbackMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to delete lesson.",
      });
    },
  });

  function handleDeleteLesson(lesson: AdminLesson) {
    const confirmed = window.confirm(
      `Delete "${lesson.title}" (#${lesson.lessonNumber})?\n\nWords assigned to this lesson will be safely returned to the available word list pool so they can be reused. This action cannot be undone.`
    );
    if (!confirmed) return;

    deleteMutation.mutate(lesson.id);
  }

  function toggleWordsExpand(id: string) {
    setExpandedLessonIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }

  // Statistics
  const stats = useMemo(() => {
    const published = lessons.filter((l) => l.status === "PUBLISHED").length;
    const drafts = lessons.filter((l) => l.status === "DRAFT").length;
    const totalWords = lessons.reduce((acc, curr) => acc + curr.wordCount, 0);

    return {
      total: lessons.length,
      published,
      drafts,
      totalWords,
    };
  }, [lessons]);

  const hasActiveFilters =
    search.trim() !== "" ||
    selectedWordListId !== "all" ||
    selectedStatus !== "all" ||
    sortBy !== "newest";

  function handleResetFilters() {
    setSearch("");
    setSelectedWordListId("all");
    setSelectedStatus("all");
    setSortBy("newest");
  }

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-gray-400">
            <span>Admin</span>
            <span>/</span>
            <span>Curriculum</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Lessons
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            View, filter, manage, and publish curriculum lessons created from word lists.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
            title="Refresh list"
          >
            <RefreshCw
              size={15}
              className={isFetching ? "animate-spin text-gray-900" : ""}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateOpen(!isCreateOpen)}
            className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-gray-900 focus:ring-offset-2"
          >
            {isCreateOpen ? (
              <>
                <X size={16} />
                <span>Close form</span>
              </>
            ) : (
              <>
                <Plus size={16} />
                <span>Create Lesson</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMessage && (
        <div
          className={`flex items-center justify-between rounded-xl border p-4 text-sm ${
            feedbackMessage.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMessage.type === "success" ? (
              <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle size={18} className="shrink-0 text-red-600" />
            )}
            <span>{feedbackMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMessage(null)}
            className="text-gray-400 hover:text-gray-700"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Expandable Create Lesson Section */}
      {isCreateOpen && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all">
          <div className="mb-6 flex items-center justify-between border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-900 text-white">
                <BookOpen size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Create a new lesson
                </h2>
                <p className="text-xs text-gray-500">
                  Select a word list to bundle the next 15 verified words into a lesson.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/admin/dashboard/lesson/create"
                className="hidden text-xs text-gray-500 hover:text-gray-900 sm:inline-flex sm:items-center sm:gap-1"
              >
                <span>Full page view</span>
                <ExternalLink size={12} />
              </Link>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                aria-label="Close form"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <CreateLessonForm
            onSuccess={() => {
              setIsCreateOpen(false);
              setFeedbackMessage({
                type: "success",
                text: "Lesson created successfully!",
              });
            }}
            onCancel={() => setIsCreateOpen(false)}
          />
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-gray-400">
            Total Lessons
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-gray-900">
            {stats.total}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-600">
            Published
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-emerald-700">
            {stats.published}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-amber-600">
            Drafts
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-amber-700">
            {stats.drafts}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-gray-400">
            Words Taught
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-gray-900">
            {stats.totalWords}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 shadow-xs space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_200px_160px_180px]">
          {/* Search bar */}
          <div className="relative">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by lesson or word list..."
              className="h-10 w-full rounded-lg border border-gray-200 pl-10 pr-9 text-sm outline-none transition focus:border-gray-500 focus:ring-2 focus:ring-gray-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Word List Filter */}
          <div>
            <select
              value={selectedWordListId}
              onChange={(e) => setSelectedWordListId(e.target.value)}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-gray-500"
            >
              <option value="all">All word lists</option>
              {wordLists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.title}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-gray-500"
            >
              <option value="all">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>

          {/* Sort By */}
          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm outline-none focus:border-gray-500"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="number_asc">Lesson # (Ascending)</option>
              <option value="number_desc">Lesson # (Descending)</option>
            </select>
          </div>
        </div>

        {/* Filter Summary & Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-gray-500">
          <span>
            Showing <strong className="text-gray-900">{lessons.length}</strong>{" "}
            {lessons.length === 1 ? "lesson" : "lessons"}
            {hasActiveFilters && " (filtered)"}
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-medium text-gray-700 hover:text-black hover:underline"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white py-16 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
          <p className="mt-3 text-sm font-medium text-gray-600">
            Loading lessons...
          </p>
        </div>
      )}

      {/* Error State */}
      {isError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <p className="mt-2 text-sm font-semibold text-red-800">
            Failed to load lessons
          </p>
          <p className="mt-1 text-xs text-red-600">
            {error instanceof Error ? error.message : "Something went wrong."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !isError && lessons.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-300 bg-white py-16 px-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gray-100 text-gray-400">
            <BookOpen size={28} />
          </div>
          <h3 className="mt-4 text-base font-semibold text-gray-900">
            No lessons found
          </h3>
          <p className="mt-1 max-w-sm text-sm text-gray-500">
            {hasActiveFilters
              ? "No lessons match your current search and filter criteria. Try adjusting your filters."
              : "No lessons have been created yet. Bundle words from your word lists into your first lesson."}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsCreateOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
              >
                <Plus size={16} />
                <span>Create first lesson</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Lessons List */}
      {!isLoading && !isError && lessons.length > 0 && (
        <div className="space-y-4">
          {lessons.map((lesson) => {
            const isExpanded = !!expandedLessonIds[lesson.id];
            const isToggling =
              statusMutation.isPending &&
              statusMutation.variables?.id === lesson.id;
            const isDeleting =
              deleteMutation.isPending &&
              deleteMutation.variables === lesson.id;

            return (
              <div
                key={lesson.id}
                className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs transition hover:border-gray-300"
              >
                {/* Main Card Row */}
                <div className="p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    {/* Left: Info */}
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Lesson number badge */}
                        <span className="inline-flex items-center rounded-md bg-gray-900 px-2 py-0.5 text-xs font-semibold text-white">
                          Lesson {lesson.lessonNumber}
                        </span>

                        {/* Status Badge */}
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            lesson.status === "PUBLISHED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                              : "bg-amber-50 text-amber-700 border border-amber-200/60"
                          }`}
                        >
                          {lesson.status === "PUBLISHED" ? "Published" : "Draft"}
                        </span>

                        {/* Word list label */}
                        <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                          <Layers size={13} className="text-gray-400" />
                          <span>{lesson.wordList.title}</span>
                        </span>
                      </div>

                      {/* Title */}
                      <h3 className="text-lg font-bold text-gray-900">
                        {lesson.title}
                      </h3>

                      {lesson.description && (
                        <p className="text-sm text-gray-600 line-clamp-2">
                          {lesson.description}
                        </p>
                      )}

                      {/* Metadata */}
                      <div className="flex flex-wrap items-center gap-4 text-xs text-gray-400 pt-1">
                        <span className="inline-flex items-center gap-1 font-medium text-gray-600">
                          <FileText size={13} />
                          {lesson.wordCount} words
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} />
                          Created {new Date(lesson.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex flex-wrap items-center gap-2 sm:self-center shrink-0">
                      {/* Publish / Draft Toggle Button */}
                      <button
                        type="button"
                        disabled={isToggling || isDeleting}
                        onClick={() =>
                          statusMutation.mutate({
                            id: lesson.id,
                            status:
                              lesson.status === "PUBLISHED"
                                ? "DRAFT"
                                : "PUBLISHED",
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          lesson.status === "PUBLISHED"
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        } disabled:opacity-50`}
                      >
                        {isToggling ? (
                          <>
                            <Loader2 size={13} className="animate-spin" />
                            <span>Updating...</span>
                          </>
                        ) : lesson.status === "PUBLISHED" ? (
                          <span>Revert to Draft</span>
                        ) : (
                          <span>Publish Lesson</span>
                        )}
                      </button>

                      {/* View Words Toggle */}
                      <button
                        type="button"
                        onClick={() => toggleWordsExpand(lesson.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
                      >
                        <span>{isExpanded ? "Hide words" : "View words"}</span>
                        {isExpanded ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        )}
                      </button>

                      {/* Delete Lesson Button */}
                      <button
                        type="button"
                        disabled={isDeleting || isToggling}
                        onClick={() => handleDeleteLesson(lesson)}
                        className="rounded-lg p-2 text-gray-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        title="Delete lesson"
                      >
                        {isDeleting ? (
                          <Loader2 size={16} className="animate-spin text-red-600" />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expandable Words List */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/70 p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                        Assigned Words ({lesson.words.length})
                      </p>
                      <span className="text-xs text-gray-400">
                        In sequence order for student study
                      </span>
                    </div>

                    {lesson.words.length === 0 ? (
                      <p className="text-xs text-gray-500 italic">
                        No words currently assigned to this lesson.
                      </p>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {lesson.words.map((w, index) => (
                          <div
                            key={w.id}
                            className="rounded-xl border border-gray-200/80 bg-white p-3 shadow-2xs"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-gray-900">
                                <span className="text-gray-400 mr-1">
                                  #{index + 1}
                                </span>
                                {w.word}
                              </span>

                              <div className="flex items-center gap-1">
                                {w.partOfSpeech && (
                                  <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                                    {w.partOfSpeech}
                                  </span>
                                )}
                                {w.difficulty !== null && (
                                  <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                                    L{w.difficulty}
                                  </span>
                                )}
                              </div>
                            </div>

                            {w.meaningEn && (
                              <p className="mt-1 text-xs text-gray-600 line-clamp-1">
                                {w.meaningEn}
                              </p>
                            )}
                            {w.meaningBn && (
                              <p className="mt-0.5 text-[11px] text-gray-400 line-clamp-1">
                                {w.meaningBn}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
