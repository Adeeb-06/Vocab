"use client";

import { useEffect, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { MemoraLoader } from "@/components/ui/memora-loader";
import EditWordMeaningModal from "./EditWordModal";
import EditWordModal from "./EditWordModal";

type Word = {
  id: string;
  word: string;
  difficulty: number | null;
  isVerified: boolean;
  isActive: boolean;
  createdAt: string;
  senses: {
    id: string;
    partOfSpeech: string;
    meaningEn: string;
    meaningBn: string;
  }[];
};
type WordsResponse = {
  words: Word[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

type Filters = {
  search: string;
  verification: string;
  active: string;
  difficulty: string;
  pageSize: number;
};

async function fetchWords(
  page: number,
  filters: Filters,
): Promise<WordsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(filters.pageSize),
    search: filters.search,
    verification: filters.verification,
    active: filters.active,
    difficulty: filters.difficulty,
  });

  const response = await fetch(`/api/admin/words?${params}`);

  if (!response.ok) {
    throw new Error("Could not load words.");
  }

  return response.json();
}

async function updateVerification(wordId: string, isVerified: boolean) {
  const response = await fetch("/api/admin/words", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ wordId, isVerified }),
  });

  if (!response.ok) {
    throw new Error("Could not update verification status.");
  }

  return response.json();
}

async function bulkUpdateWords(payload: {
  wordIds: string[];
  difficulty?: number;
  isVerified?: boolean;
}) {
  const response = await fetch("/api/admin/words", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Bulk update failed.");
  }

  return data;
}
async function updateDifficulty(wordId: string, difficulty: number | null) {
  const response = await fetch("/api/admin/words", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ wordId, difficulty }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Could not update difficulty.");
  }

  return data;
}

async function updateWordMeaning({
  wordId,
  senseId,
  meaningEn,
  meaningBn,
}: {
  wordId: string;
  senseId: string;
  meaningEn: string;
  meaningBn: string;
}) {
  const response = await fetch("/api/admin/words/meaning", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      wordId,
      senseId,
      meaningEn,
      meaningBn,
    }),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Could not update meanings.");
  }

  return data;
}

export default function WordsTable() {
  const queryClient = useQueryClient();
  const [copiedWordId, setCopiedWordId] = useState<string | null>(null);
  const [difficultyValues, setDifficultyValues] = useState<
    Record<string, string>
  >({});

  const [selectedWordIds, setSelectedWordIds] = useState<string[]>([]);
  const [bulkDifficulty, setBulkDifficulty] = useState("");

  const [editingWordId, setEditingWordId] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Filters>({
    search: "",
    verification: "all",
    active: "all",
    pageSize: 10,
    difficulty: "all",
  });

  const [searchInput, setSearchInput] = useState("");

  // Debounce search input
  useEffect(() => {
    const timeout = setTimeout(() => {
      setFilters((current) => ({
        ...current,
        search: searchInput.trim(),
      }));
      setPage(1);
    }, 350);

    return () => clearTimeout(timeout);
  }, [searchInput]);

  const queryKey = ["admin-words", page, filters] as const;

  const { data, isPending, isFetching, isError, error } = useQuery({
    queryKey,
    queryFn: () => fetchWords(page, filters),
    placeholderData: keepPreviousData,
  });

  async function handleDeleteWord(wordId: string, word: string) {
    const confirmed = window.confirm(
      `Are you sure you want to permanently delete "${word}"?\n\nThis action cannot be undone.`,
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/admin/words/${wordId}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to delete word.");
        return;
      }

      alert(data.message);

      queryClient.invalidateQueries({
        queryKey: ["admin-words"],
      });
    } catch {
      alert("Something went wrong while deleting the word.");
    }
  }

  const verificationMutation = useMutation({
    mutationFn: ({
      wordId,
      isVerified,
    }: {
      wordId: string;
      isVerified: boolean;
    }) => updateVerification(wordId, isVerified),

    onMutate: async ({ wordId, isVerified }) => {
      await queryClient.cancelQueries({
        queryKey: ["admin-words"],
      });

      const previousData = queryClient.getQueryData<WordsResponse>(queryKey);

      queryClient.setQueryData<WordsResponse>(queryKey, (old) => {
        if (!old) return old;

        return {
          ...old,
          words: old.words.map((word) =>
            word.id === wordId ? { ...word, isVerified } : word,
          ),
        };
      });

      return { previousData };
    },

    onError: (_error, _variables, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin-words"],
      });
    },
  });

  const bulkMutation = useMutation({
    mutationFn: bulkUpdateWords,

    onSuccess: (data) => {
      setSelectedWordIds([]);
      setBulkDifficulty("");

      queryClient.invalidateQueries({
        queryKey: ["admin-words"],
      });

      console.log(`Updated ${data.updatedCount} words.`);
    },
  });

  const difficultyMutation = useMutation({
    mutationFn: ({
      wordId,
      difficulty,
    }: {
      wordId: string;
      difficulty: number | null;
    }) => updateDifficulty(wordId, difficulty),

    onSuccess: (_data, variables) => {
      setDifficultyValues((current) => {
        const updated = { ...current };
        delete updated[variables.wordId];
        return updated;
      });
    },

    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin-words"],
      });
    },
  });

  const updateFilter = (
    key: "verification" | "active" | "difficulty" | "pageSize",
    value: string,
  ) => {
    setFilters((current) => ({
      ...current,
      [key]: key === "pageSize" ? Number(value) : value,
    }));

    setPage(1);
  };

  async function handleCopyWord(word: Word) {
    const text = `${word.word} english and bangla meaning`;

    try {
      await navigator.clipboard.writeText(text);
      setCopiedWordId(word.id);

      setTimeout(() => {
        setCopiedWordId(null);
      }, 1500);
    } catch (error) {
      console.error("Failed to copy:", error);
    }
  }

  const pagination = data?.pagination;
  const words = data?.words ?? [];

  const currentPageIds = words.map((word) => word.id);

  const allPageSelected =
    currentPageIds.length > 0 &&
    currentPageIds.every((id) => selectedWordIds.includes(id));

  function toggleWordSelection(wordId: string) {
    setSelectedWordIds((current) =>
      current.includes(wordId)
        ? current.filter((id) => id !== wordId)
        : [...current, wordId],
    );
  }

  function togglePageSelection() {
    setSelectedWordIds((current) => {
      if (allPageSelected) {
        return current.filter((id) => !currentPageIds.includes(id));
      }

      return [...new Set([...current, ...currentPageIds])];
    });
  }

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search words..."
            className="w-full rounded-lg border px-4 py-2.5 text-sm outline-none transition focus:border-gray-500"
          />
        </div>

        <select
          value={filters.verification}
          onChange={(e) => updateFilter("verification", e.target.value)}
          className="rounded-lg border bg-white px-3 py-2.5 text-sm outline-none"
        >
          <option value="all">All verification</option>
          <option value="verified">Verified</option>
          <option value="unverified">Unverified</option>
        </select>

        <select
          value={filters.active}
          onChange={(e) => updateFilter("active", e.target.value)}
          className="rounded-lg border bg-white px-3 py-2.5 text-sm outline-none"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <select
          value={filters.difficulty}
          onChange={(e) => updateFilter("difficulty", e.target.value)}
          className="rounded-lg border bg-white px-3 py-2.5 text-sm outline-none"
        >
          <option value="all">All difficulties</option>
          <option value="0">Level 0</option>
          <option value="1">Level 1</option>
          <option value="2">Level 2</option>
        </select>

        <select
          value={filters.pageSize}
          onChange={(e) => updateFilter("pageSize", e.target.value)}
          className="rounded-lg border bg-white px-3 py-2.5 text-sm outline-none"
        >
          <option value={10}>10 per page</option>
          <option value={20}>20 per page</option>
          <option value={50}>50 per page</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border bg-white">
        {/* Bulk Actions */}
        <div className="mb-4 rounded-xl border bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-gray-900">
                Bulk actions
              </p>
              <p className="text-xs text-gray-500">
                {selectedWordIds.length} words selected
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedWordIds([])}
              disabled={selectedWordIds.length === 0}
              className="text-xs font-medium text-gray-500 hover:text-red-600 disabled:opacity-40"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bulk difficulty */}
            <input
              type="number"
              step="1"
              value={bulkDifficulty}
              onChange={(e) => setBulkDifficulty(e.target.value)}
              placeholder="Difficulty number"
              className="w-36 rounded-lg border px-3 py-2 text-sm outline-none focus:border-gray-500"
            />

            <button
              type="button"
              disabled={
                selectedWordIds.length === 0 ||
                bulkDifficulty.trim() === "" ||
                !Number.isInteger(Number(bulkDifficulty)) ||
                bulkMutation.isPending
              }
              onClick={() =>
                bulkMutation.mutate({
                  wordIds: selectedWordIds,
                  difficulty: Number(bulkDifficulty),
                })
              }
              className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Update difficulty
            </button>

            <div className="hidden h-7 border-l sm:block" />

            {/* Bulk verification */}
            <button
              type="button"
              disabled={selectedWordIds.length === 0 || bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  wordIds: selectedWordIds,
                  isVerified: true,
                })
              }
              className="rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm font-medium text-green-700 hover:bg-green-100 disabled:opacity-40"
            >
              Verify selected
            </button>

            <button
              type="button"
              disabled={selectedWordIds.length === 0 || bulkMutation.isPending}
              onClick={() =>
                bulkMutation.mutate({
                  wordIds: selectedWordIds,
                  isVerified: false,
                })
              }
              className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-40"
            >
              Unverify selected
            </button>
          </div>

          {bulkMutation.isPending && (
            <p className="text-xs text-gray-500">Updating selected words...</p>
          )}

          {bulkMutation.isError && (
            <p className="text-xs text-red-600">{bulkMutation.error.message}</p>
          )}

          {bulkMutation.isSuccess && (
            <p className="text-xs text-green-600">
              Successfully updated {bulkMutation.data.updatedCount} words.
            </p>
          )}
        </div>
        <div className="flex items-center justify-between border-b px-5 py-4">
          <div>
            <h2 className="font-semibold text-gray-900">All words</h2>
            <p className="mt-1 text-xs text-gray-500">
              {pagination?.total ?? 0} words found
            </p>
          </div>

          {isFetching && !isPending && (
            <MemoraLoader size="sm" compact label="Updating words" />
          )}
        </div>

        {isPending ? (
          <MemoraLoader label="Loading words" className="py-10" />
        ) : isError ? (
          <div className="p-10 text-center">
            <p className="text-sm text-red-600">
              {error.message || "Something went wrong."}
            </p>
            <button
              onClick={() =>
                queryClient.invalidateQueries({
                  queryKey: ["admin-words"],
                })
              }
              className="mt-3 text-sm font-medium underline"
            >
              Try again
            </button>
          </div>
        ) : words.length === 0 ? (
          <div className="p-10 text-center text-sm text-gray-500">
            No words found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="w-12 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={togglePageSelection}
                      className="h-4 w-4 cursor-pointer rounded accent-gray-900"
                      title="Select all words on this page"
                    />
                  </th>

                  <th className="px-5 py-3 font-medium">Word</th>
                  <th className="px-5 py-3 font-medium">Meaning</th>
                  <th className="px-5 py-3 font-medium">Difficulty</th>
                  <th className="px-5 py-3 font-medium">Options</th>
                  <th className="px-5 py-3 text-right font-medium">
                    Verification
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {words.map((word) => {
                  const sense = word.senses[0];

                  return (
                    <tr
                      key={word.id}
                      className={`transition hover:bg-gray-50 ${
                        selectedWordIds.includes(word.id) ? "bg-blue-50/50" : ""
                      }`}
                    >
                      <td className="px-4 py-4">
                        <input
                          type="checkbox"
                          checked={selectedWordIds.includes(word.id)}
                          onChange={() => toggleWordSelection(word.id)}
                          className="h-4 w-4 cursor-pointer rounded accent-gray-900"
                        />
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-gray-900">
                            {word.word}
                          </p>

                          <button
                            type="button"
                            onClick={() => handleCopyWord(word)}
                            className="rounded-md border border-gray-200 px-2 py-1 text-[11px] font-medium text-gray-500 transition hover:border-gray-400 hover:bg-gray-50 hover:text-gray-900"
                            title="Copy word and meanings"
                          >
                            {copiedWordId === word.id ? "Copied!" : "Copy"}
                          </button>
                        </div>

                        <p className="mt-1 text-xs text-gray-500">
                          {sense?.partOfSpeech || "No part of speech"}
                        </p>
                      </td>
                      <td className="max-w-xs px-5 py-4">
                        <p className="truncate text-gray-700">
                          {sense?.meaningEn || "No meaning added"}
                        </p>

                        <p className="mt-1 truncate text-xs text-gray-500">
                          {sense?.meaningBn || "—"}
                        </p>

                        {sense && (
                          <button
                            type="button"
                            onClick={() => setEditingWordId(word.id)}
                            className="mt-2 text-xs font-medium text-violet-600 hover:text-violet-800"
                          >
                            Edit complete word
                          </button>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            step="1"
                            value={
                              difficultyValues[word.id] ??
                              (word.difficulty !== null
                                ? String(word.difficulty)
                                : "")
                            }
                            onChange={(e) =>
                              setDifficultyValues((current) => ({
                                ...current,
                                [word.id]: e.target.value,
                              }))
                            }
                            className="w-20 rounded-lg border px-2 py-1.5 text-sm outline-none focus:border-gray-500"
                            placeholder="—"
                          />

                          <button
                            type="button"
                            disabled={
                              difficultyMutation.isPending ||
                              difficultyValues[word.id] === undefined
                            }
                            onClick={() => {
                              const value = difficultyValues[word.id];

                              if (value === undefined) return;

                              const difficulty =
                                value.trim() === "" ? null : Number(value);

                              if (
                                difficulty !== null &&
                                !Number.isInteger(difficulty)
                              ) {
                                return;
                              }

                              difficultyMutation.mutate({
                                wordId: word.id,
                                difficulty,
                              });
                            }}
                            className="rounded-md bg-gray-900 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => handleDeleteWord(word.id, word.word)}
                          className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          disabled={verificationMutation.isPending}
                          onClick={() =>
                            verificationMutation.mutate({
                              wordId: word.id,
                              isVerified: !word.isVerified,
                            })
                          }
                          className={`rounded-lg px-3 py-2 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            word.isVerified
                              ? "border border-gray-200 text-gray-700 hover:bg-gray-100"
                              : "bg-gray-900 text-white hover:bg-gray-700"
                          }`}
                        >
                          {word.isVerified ? "Verified" : "Verify"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination && (
          <div className="flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-gray-500">
              Showing{" "}
              {pagination.total === 0 ? 0 : (page - 1) * filters.pageSize + 1}
              {" – "}
              {Math.min(page * filters.pageSize, pagination.total)} of{" "}
              {pagination.total}
            </p>

            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1 || isFetching}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="px-2 text-sm text-gray-600">
                {page} / {Math.max(1, pagination.totalPages)}
              </span>

              <button
                disabled={page >= pagination.totalPages || isFetching}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border px-3 py-2 text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
      {editingWordId && (
        <EditWordModal
          wordId={editingWordId}
          onClose={() => setEditingWordId(null)}
          onSaved={() => {
            queryClient.invalidateQueries({
              queryKey: ["admin-words"],
            });
          }}
        />
      )}
    </div>
  );
}
