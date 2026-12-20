
import { NextRequest, NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

type ExampleInput = {
  id?: string;
  sentence: string;
};

type SenseInput = {
  id?: string;
  partOfSpeech: string;
  meaningEn: string;
  meaningBn: string;
  synonyms: string[];
  antonyms: string[];
  collocations: string[];
  examples: ExampleInput[];
};

type UpdateWordInput = {
  word: string;
  ipa: string | null;
  audioUrl: string | null;
  difficulty: number | null;
  sources: string[];
  isVerified: boolean;
  isActive: boolean;
  senses: SenseInput[];
};

function validStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item) => typeof item === "string")
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validatePayload(body: unknown): body is UpdateWordInput {
  if (!isRecord(body)) return false;

  if (
    typeof body.word !== "string" ||
    !body.word.trim() ||
    !(body.ipa === null || typeof body.ipa === "string") ||
    !(body.audioUrl === null || typeof body.audioUrl === "string") ||
    !(
      body.difficulty === null ||
      (typeof body.difficulty === "number" &&
        Number.isInteger(body.difficulty) &&
        body.difficulty >= 0)
    ) ||
    !validStringArray(body.sources) ||
    typeof body.isVerified !== "boolean" ||
    typeof body.isActive !== "boolean" ||
    !Array.isArray(body.senses) ||
    body.senses.length === 0
  ) {
    return false;
  }

  return body.senses.every((sense: unknown) => {
    if (!isRecord(sense)) return false;

    if (
      (sense.id !== undefined &&
        (typeof sense.id !== "string" ||
          !objectIdRegex.test(sense.id))) ||
      typeof sense.partOfSpeech !== "string" ||
      !sense.partOfSpeech.trim() ||
      typeof sense.meaningEn !== "string" ||
      !sense.meaningEn.trim() ||
      typeof sense.meaningBn !== "string" ||
      !sense.meaningBn.trim() ||
      !validStringArray(sense.synonyms) ||
      !validStringArray(sense.antonyms) ||
      !validStringArray(sense.collocations) ||
      !Array.isArray(sense.examples)
    ) {
      return false;
    }

    return sense.examples.every((example: unknown) => {
      if (!isRecord(example)) return false;
      return (
        (example.id === undefined ||
          (typeof example.id === "string" && objectIdRegex.test(example.id))) &&
        typeof example.sentence === "string" &&
        !!example.sentence.trim()
      );
    });
  });
}

const wordSelect = {
  id: true,
  word: true,
  ipa: true,
  audioUrl: true,
  difficulty: true,
  sources: true,
  isVerified: true,
  isActive: true,
  senses: {
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      partOfSpeech: true,
      meaningEn: true,
      meaningBn: true,
      synonyms: true,
      antonyms: true,
      collocations: true,
      examples: {
        orderBy: { createdAt: "asc" as const },
        select: {
          id: true,
          sentence: true,
        },
      },
    },
  },
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ wordId: string }> }
) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const { wordId } = await params;

    if (!objectIdRegex.test(wordId)) {
      return NextResponse.json(
        { success: false, message: "Invalid word ID." },
        { status: 400 }
      );
    }

    const word = await prisma.word.findUnique({
      where: { id: wordId },
      select: wordSelect,
    });

    if (!word) {
      return NextResponse.json(
        { success: false, message: "Word not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, word });
  } catch (error) {
    console.error("GET_WORD_ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch word." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ wordId: string }> }
) {
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const { wordId } = await params;
    const body = await request.json();

    if (!objectIdRegex.test(wordId) || !validatePayload(body)) {
      return NextResponse.json(
        { success: false, message: "Invalid word data." },
        { status: 400 }
      );
    }

    const existingWord = await prisma.word.findUnique({
      where: { id: wordId },
      select: {
        id: true,
        senses: {
          select: {
            id: true,
            examples: {
              select: { id: true },
            },
          },
        },
      },
    });

    if (!existingWord) {
      return NextResponse.json(
        { success: false, message: "Word not found." },
        { status: 404 }
      );
    }

    // Every supplied existing sense must belong to this word.
    const existingSenseIds = new Set(
      existingWord.senses.map((sense) => sense.id)
    );

    for (const sense of body.senses) {
      if (sense.id && !existingSenseIds.has(sense.id)) {
        return NextResponse.json(
          { success: false, message: "Invalid sense ID." },
          { status: 400 }
        );
      }

      const existingSense = existingWord.senses.find(
        (item) => item.id === sense.id
      );

      const existingExampleIds = new Set(
        existingSense?.examples.map((example) => example.id) ?? []
      );

      for (const example of sense.examples) {
        if (example.id && !existingExampleIds.has(example.id)) {
          return NextResponse.json(
            { success: false, message: "Invalid example ID." },
            { status: 400 }
          );
        }
      }
    }

    const updatedWord = await prisma.word.update({
      where: { id: wordId },
      data: {
        word: body.word.trim(),
        ipa: body.ipa?.trim() || null,
        audioUrl: body.audioUrl?.trim() || null,
        difficulty: body.difficulty,
        sources: body.sources.map((s) => s.trim()).filter(Boolean),
        isVerified: body.isVerified,
        isActive: body.isActive,

        senses: {
          create: body.senses
            .filter((sense) => !sense.id)
            .map((sense) => ({
              partOfSpeech: sense.partOfSpeech.trim(),
              meaningEn: sense.meaningEn.trim(),
              meaningBn: sense.meaningBn.trim(),
              synonyms: sense.synonyms,
              antonyms: sense.antonyms,
              collocations: sense.collocations,
              examples: {
                create: sense.examples.map((example) => ({
                  sentence: example.sentence.trim(),
                })),
              },
            })),

          update: body.senses
            .filter((sense) => sense.id)
            .map((sense) => ({
              where: { id: sense.id! },
              data: {
                partOfSpeech: sense.partOfSpeech.trim(),
                meaningEn: sense.meaningEn.trim(),
                meaningBn: sense.meaningBn.trim(),
                synonyms: sense.synonyms,
                antonyms: sense.antonyms,
                collocations: sense.collocations,

                examples: {
                  create: sense.examples
                    .filter((example) => !example.id)
                    .map((example) => ({
                      sentence: example.sentence.trim(),
                    })),

                  update: sense.examples
                    .filter((example) => example.id)
                    .map((example) => ({
                      where: { id: example.id! },
                      data: {
                        sentence: example.sentence.trim(),
                      },
                    })),
                },
              },
            })),
        },
      },
      select: wordSelect,
    });

    return NextResponse.json({
      success: true,
      message: "Word updated successfully.",
      word: updatedWord,
    });
  } catch (error) {
    console.error("UPDATE_COMPLETE_WORD_ERROR:", error);

    if (
      error instanceof Error &&
      error.message.includes("Unique constraint")
    ) {
      return NextResponse.json(
        { success: false, message: "This word already exists." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, message: "Failed to update word." },
      { status: 500 }
    );
  }
}


export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ wordId: string }> }
) {
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const { wordId } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(wordId)) {
      return NextResponse.json(
        { success: false, message: "Invalid word ID." },
        { status: 400 }
      );
    }

    const existingWord = await prisma.word.findUnique({
      where: { id: wordId },
      select: {
        id: true,
        word: true,
        userProgress: { select: { id: true }, take: 1 },
        answerAttempts: { select: { id: true }, take: 1 },
        listItems: {
          select: {
            lesson: {
              select: { status: true },
            },
          },
        },
      },
    });

    if (!existingWord) {
      return NextResponse.json(
        { success: false, message: "Word not found." },
        { status: 404 }
      );
    }

    const hasPublishedLesson = existingWord.listItems.some(
      (item) => item.lesson?.status === "PUBLISHED"
    );

    const hasLearningHistory =
      existingWord.userProgress.length > 0 ||
      existingWord.answerAttempts.length > 0;

    const activeRecallSession =
      await prisma.userActiveRecallSession.findFirst({
        where: {
          wordIds: { has: wordId },
        },
        select: { id: true },
      });

    if (
      hasPublishedLesson ||
      hasLearningHistory ||
      activeRecallSession
    ) {
      return NextResponse.json(
        {
          success: false,
          code: "WORD_IN_USE",
          message:
            "This word is being used in published lessons or learning records. Deactivate it instead of permanently deleting it.",
        },
        { status: 409 }
      );
    }

    await prisma.word.delete({
      where: { id: wordId },
    });

    return NextResponse.json({
      success: true,
      message: `"${existingWord.word}" deleted successfully.`,
    });
  } catch (error) {
    console.error("DELETE_WORD_ERROR:", error);

    return NextResponse.json(
      { success: false, message: "Failed to delete word." },
      { status: 500 }
    );
  }
}
