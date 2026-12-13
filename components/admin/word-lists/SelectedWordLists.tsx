"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { VerifiedWord } from "@/lib/admin/word-list";

type Props = {
  words: VerifiedWord[];
  onRemove: (wordId: string) => void;
  onMove: (fromIndex: number, toIndex: number) => void;
};

type SortableWordRowProps = {
  word: VerifiedWord;
  index: number;
  onRemove: (wordId: string) => void;
};

function SortableWordRow({ word, index, onRemove }: SortableWordRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(word.wordId) });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 px-5 py-3 ${
        isDragging
          ? "bg-violet-50/70 opacity-50"
          : "bg-white"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag ${word.word} to reorder`}
        title="Drag to reorder"
        className="flex size-8 shrink-0 cursor-grab items-center justify-center rounded-md text-gray-400 touch-none select-none hover:bg-gray-100 hover:text-gray-700 active:cursor-grabbing"
      >
        <svg
          viewBox="0 0 20 20"
          fill="currentColor"
          className="pointer-events-none size-5"
          aria-hidden="true"
        >
          <circle cx="7" cy="5" r="1.3" />
          <circle cx="13" cy="5" r="1.3" />
          <circle cx="7" cy="10" r="1.3" />
          <circle cx="13" cy="10" r="1.3" />
          <circle cx="7" cy="15" r="1.3" />
          <circle cx="13" cy="15" r="1.3" />
        </svg>
      </button>

      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-gray-100 text-xs font-semibold text-gray-600">
        {index + 1}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900">
          {word.word}
        </p>

        <p className="truncate text-xs text-gray-500">
          {word.senses[0]?.meaningEn || "No meaning"}
        </p>
      </div>

      <button
        type="button"
        onClick={() => onRemove(word.wordId)}
        className="shrink-0 rounded-md px-2 py-1.5 text-xs text-red-600 hover:bg-red-50"
      >
        Remove
      </button>
    </div>
  );
}

export default function SelectedListWords({
  words,
  onRemove,
  onMove,
}: Props) {
  const [activeWord, setActiveWord] = useState<VerifiedWord | null>(null);

  const sortableIds = useMemo(
    () => words.map((word) => String(word.wordId)),
    [words]
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  function handleDragStart(event: DragStartEvent) {
    const found = words.find(
      (word) => String(word.wordId) === String(event.active.id)
    );
    setActiveWord(found ?? null);
  }

  function clearDragState() {
    setActiveWord(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    clearDragState();

    const { active, over } = event;

    if (!over || String(active.id) === String(over.id)) {
      return;
    }

    const fromIndex = words.findIndex(
      (item) => String(item.wordId) === String(active.id)
    );
    const toIndex = words.findIndex(
      (item) => String(item.wordId) === String(over.id)
    );

    if (fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex) {
      onMove(fromIndex, toIndex);
    }
  }

  return (
    <section className="rounded-xl border bg-white">
      <div className="rounded-t-xl border-b p-5">
        <h2 className="font-semibold text-gray-900">
          Selected words
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Drag the handle to change the word order.
        </p>
      </div>

      {words.length === 0 ? (
        <div className="p-8 text-center text-sm text-gray-500">
          Select words to build your list.
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={clearDragState}
        >
          <SortableContext
            items={sortableIds}
            strategy={verticalListSortingStrategy}
          >
            <div className="divide-y">
              {words.map((word, index) => (
                <SortableWordRow
                  key={word.wordId}
                  word={word}
                  index={index}
                  onRemove={onRemove}
                />
              ))}
            </div>
          </SortableContext>

          <DragOverlay>
            {activeWord ? (
              <div className="flex items-center gap-3 rounded-lg border bg-white px-5 py-3 shadow-lg ring-1 ring-violet-200">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-gray-900">
                    {activeWord.word}
                  </p>
                  <p className="truncate text-xs text-gray-500">
                    {activeWord.senses[0]?.meaningEn || "No meaning"}
                  </p>
                </div>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </section>
  );
}