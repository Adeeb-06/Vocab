
"use client";

import { useEffect, useState } from "react";
import { MemoraLoader } from "@/components/ui/memora-loader";

type Example = {
  id?: string;
  sentence: string;
};

type Sense = {
  id?: string;
  partOfSpeech: string;
  meaningEn: string;
  meaningBn: string;
  synonyms: string[];
  antonyms: string[];
  collocations: string[];
  examples: Example[];
};

type WordData = {
  word: string;
  ipa: string | null;
  audioUrl: string | null;
  difficulty: number | null;
  sources: string[];
  isVerified: boolean;
  isActive: boolean;
  senses: Sense[];
};

type Props = {
  wordId: string;
  onClose: () => void;
  onSaved: () => void;
};

const emptySense: Sense = {
  partOfSpeech: "",
  meaningEn: "",
  meaningBn: "",
  synonyms: [],
  antonyms: [],
  collocations: [],
  examples: [],
};

function TagInput({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const [input, setInput] = useState("");

  function addValue() {
    const value = input.trim();
    if (!value) return;

    onChange([...values, value]);
    setInput("");
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-700">
        {label}
      </label>

      <div className="flex flex-wrap gap-2">
        {values.map((value, index) => (
          <span
            key={`${value}-${index}`}
            className="flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs text-violet-800"
          >
            {value}
            <button
              type="button"
              onClick={() =>
                onChange(values.filter((_, i) => i !== index))
              }
              className="font-bold"
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addValue();
            }
          }}
          placeholder={`Add ${label.toLowerCase()}...`}
          className="min-w-0 flex-1 rounded-lg border p-2 text-sm"
        />
        <button
          type="button"
          onClick={addValue}
          className="rounded-lg border px-3 text-sm"
        >
          Add
        </button>
      </div>
    </div>
  );
}

export default function EditWordModal({
  wordId,
  onClose,
  onSaved,
}: Props) {
  const [form, setForm] = useState<WordData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadWord() {
      try {
        const response = await fetch(
          `/api/admin/words/${wordId}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Failed to load word.");
        }

        if (!cancelled) {
          setForm(data.word);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load word."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadWord();

    return () => {
      cancelled = true;
    };
  }, [wordId]);

  function updateSense(index: number, changes: Partial<Sense>) {
    setForm((current) => {
      if (!current) return current;

      return {
        ...current,
        senses: current.senses.map((sense, i) =>
          i === index ? { ...sense, ...changes } : sense
        ),
      };
    });
  }

  function updateExample(
    senseIndex: number,
    exampleIndex: number,
    sentence: string
  ) {
    const sense = form?.senses[senseIndex];
    if (!sense) return;

    updateSense(senseIndex, {
      examples: sense.examples.map((example, i) =>
        i === exampleIndex ? { ...example, sentence } : example
      ),
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;

    setSaving(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/words/${wordId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(form),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to save word.");
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-5">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Edit word
            </h2>
            <p className="text-xs text-gray-500">
              Update vocabulary information and senses.
            </p>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="text-xl text-gray-500"
          >
            ×
          </button>
        </div>

        {loading ? (
          <MemoraLoader label="Loading word information" className="py-12" />
        ) : !form ? (
          <div className="p-8 text-center text-sm text-red-600">
            {error || "Could not load word."}
          </div>
        ) : (
          <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-6 overflow-y-auto p-5">
              <section className="space-y-3">
                <h3 className="font-semibold text-gray-900">
                  Basic information
                </h3>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Word
                  </label>
                  <input
                    required
                    value={form.word}
                    onChange={(e) =>
                      setForm({ ...form, word: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      IPA pronunciation
                    </label>
                    <input
                      value={form.ipa ?? ""}
                      onChange={(e) =>
                        setForm({ ...form, ipa: e.target.value })
                      }
                      className={inputClass}
                      placeholder="/əˈbʌndənt/"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Difficulty
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.difficulty ?? ""}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          difficulty:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                      className={inputClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium">
                    Audio URL
                  </label>
                  <input
                    type="url"
                    value={form.audioUrl ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, audioUrl: e.target.value })
                    }
                    className={inputClass}
                    placeholder="https://..."
                  />
                </div>

                <TagInput
                  label="Sources"
                  values={form.sources}
                  onChange={(sources) =>
                    setForm({ ...form, sources })
                  }
                />
              </section>

              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900">
                    Word senses ({form.senses.length})
                  </h3>

                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        senses: [
                          ...form.senses,
                          { ...emptySense },
                        ],
                      })
                    }
                    className="rounded-lg bg-violet-50 px-3 py-2 text-xs font-medium text-violet-700"
                  >
                    + Add sense
                  </button>
                </div>

                {form.senses.map((sense, index) => (
                  <div
                    key={sense.id ?? `new-${index}`}
                    className="space-y-4 rounded-xl border border-gray-200 p-4"
                  >
                    <h4 className="font-semibold text-sm">
                      Sense {index + 1}
                    </h4>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Part of speech
                      </label>
                      <input
                        required
                        value={sense.partOfSpeech}
                        onChange={(e) =>
                          updateSense(index, {
                            partOfSpeech: e.target.value,
                          })
                        }
                        className={inputClass}
                        placeholder="noun, verb, adjective..."
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        English meaning
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={sense.meaningEn}
                        onChange={(e) =>
                          updateSense(index, {
                            meaningEn: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Bangla meaning
                      </label>
                      <textarea
                        required
                        rows={2}
                        value={sense.meaningBn}
                        onChange={(e) =>
                          updateSense(index, {
                            meaningBn: e.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>

                    <TagInput
                      label="Synonyms"
                      values={sense.synonyms}
                      onChange={(synonyms) =>
                        updateSense(index, { synonyms })
                      }
                    />

                    <TagInput
                      label="Antonyms"
                      values={sense.antonyms}
                      onChange={(antonyms) =>
                        updateSense(index, { antonyms })
                      }
                    />

                    <TagInput
                      label="Collocations"
                      values={sense.collocations}
                      onChange={(collocations) =>
                        updateSense(index, { collocations })
                      }
                    />

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <label className="text-sm font-medium">
                          Example sentences
                        </label>

                        <button
                          type="button"
                          onClick={() =>
                            updateSense(index, {
                              examples: [
                                ...sense.examples,
                                { sentence: "" },
                              ],
                            })
                          }
                          className="text-xs font-medium text-violet-700"
                        >
                          + Add example
                        </button>
                      </div>

                      {sense.examples.map((example, exampleIndex) => (
                        <textarea
                          key={example.id ?? `example-${exampleIndex}`}
                          rows={2}
                          value={example.sentence}
                          onChange={(e) =>
                            updateExample(
                              index,
                              exampleIndex,
                              e.target.value
                            )
                          }
                          className={inputClass}
                          placeholder="Write an example sentence..."
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </section>

              <section className="space-y-3">
                <h3 className="font-semibold text-gray-900">
                  Content status
                </h3>

                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isVerified}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        isVerified: e.target.checked,
                      })
                    }
                  />
                  Verified
                </label>

                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        isActive: e.target.checked,
                      })
                    }
                  />
                  Active
                </label>
              </section>

              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 border-t bg-white p-4">
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving || form.senses.length === 0}
                className="rounded-lg bg-violet-700 px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save all changes"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
