import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAccessibleLesson } from "@/lib/student/lesson-access";
import { getAudioBucket } from "@/lib/mongodb-audio";
import { clozeDistractorTerms, clozeHint, clozeOptions } from "@/lib/student/cloze-question-utils";

type RouteContext = {
  params: Promise<{ lessonId: string }>;
};

const OPTION_PATTERNS = new Set([
  "multiple_choice",
  "collocation_blank",
  "sentence_blank",
]);

export async function GET(request: NextRequest, { params }: RouteContext) {
  await connection();
  const auth = await requireApiRole(request, "user");

  if (!auth.ok) {
    return auth.response;
  }

  try {
    const { lessonId } = await params;

    if (!/^[a-f\d]{24}$/i.test(lessonId)) {
      return NextResponse.json(
        { error: "Invalid lesson ID." },
        { status: 400 },
      );
    }

    const access = await getAccessibleLesson(auth.user.id, lessonId);

    if (!access.ok) {
      return NextResponse.json(
        { error: access.error },
        { status: access.status },
      );
    }

    const [lesson, progress] = await Promise.all([
      prisma.lesson.findUnique({
        where: { id: lessonId },
        select: {
          id: true,
          title: true,
          description: true,
          lessonNumber: true,
          items: {
            orderBy: { lessonOrder: "asc" },
            select: {
              id: true,
              lessonOrder: true,
              word: {
                select: {
                  id: true,
                  word: true,
                  ipa: true,
                  audioUrl: true,
                  difficulty: true,

                  senses: {
                    select: {
                      id: true,
                      partOfSpeech: true,
                      meaningEn: true,
                      meaningBn: true,
                      synonyms: true,
                      antonyms: true,
                      collocations: true,

                      examples: {
                        select: {
                          id: true,
                          sentence: true,
                        },
                      },
                    },
                  },

                  // Clozes are fetched only through Word.clozes.
                  // Never expose answerText or acceptedAnswers.
                  clozes: {
                    where: {
                      isVerified: true,
                    },
                    orderBy: [
                      { difficultyLevel: "asc" },
                      { id: "asc" },
                    ],
                    take: 2,
                    select: {
                      id: true,
                      pattern: true,
                      prompt: true,
                      difficultyLevel: true,
                      config: true,
                      sense: {
                        select: {
                          partOfSpeech: true,
                          meaningEn: true,
                          meaningBn: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),

      prisma.userLessonProgress.findUnique({
        where: {
          userId_lessonId: {
            userId: auth.user.id,
            lessonId,
          },
        },
        select: {
          status: true,
          score: true,
          lessonState: true,
          startedAt: true,
          completedAt: true,
        },
      }),
    ]);

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
    }

    // Fetch available UK audio files for all words in this lesson.
    const wordIds = lesson.items.map((item) => item.word.id);

    const answerPool = wordIds.length > 0
      ? await prisma.wordCloze.findMany({
          where: { wordId: { in: wordIds }, isVerified: true },
          select: {
            id: true,
            wordId: true,
            answerText: true,
            acceptedAnswers: true,
          },
        })
      : [];

    const clozeById = new Map(answerPool.map((cloze) => [cloze.id, cloze]));
    const lessonWordCandidates = clozeDistractorTerms(lesson.items.map(({ word }) => ({
      word: word.word,
      senses: word.senses,
      clozes: [],
    })));
    const lessonClozeCandidates = answerPool.flatMap((cloze) => [cloze.answerText, ...cloze.acceptedAnswers]);
    const candidateTerms = [...lessonWordCandidates, ...lessonClozeCandidates];
    const lessonWithOptions = {
      ...lesson,
      items: lesson.items.map((item) => ({
        ...item,
        word: {
          ...item.word,
          clozes: item.word.clozes.map((cloze) => {
            const source = clozeById.get(cloze.id);
            const hint = clozeHint(cloze.pattern, cloze.config, cloze.sense, source?.answerText ?? "");

            if (!OPTION_PATTERNS.has(cloze.pattern)) {
              return { ...cloze, hint, options: [] as string[] };
            }

            if (!source) return { ...cloze, hint, options: [] as string[] };

            return {
              ...cloze,
              hint,
              options: clozeOptions(source.answerText, source.acceptedAnswers, candidateTerms, `${lessonId}:${cloze.id}`),
            };
          }),
        },
      })),
    };

    const audioFiles =
      wordIds.length > 0
        ? await (
            await getAudioBucket()
          )
            .find({
              "metadata.wordId": { $in: wordIds },
              "metadata.accent": "uk",
            })
            .toArray()
        : [];

    const audioWordIds = new Set(
      audioFiles.map((file) => String(file.metadata?.wordId ?? "")),
    );

    // Attach the streaming URL to each word.
    const lessonWithAudio = {
      ...lessonWithOptions,
      items: lessonWithOptions.items.map((item) => ({
        ...item,
        word: {
          ...item.word,
          audioUrl: audioWordIds.has(item.word.id)
            ? `/api/admin/audio/${item.word.id}?accent=uk`
            : null,
        },
      })),
    };

  return NextResponse.json({
  lesson: lessonWithAudio,
  progress,
});
  } catch (error) {
    console.error("GET student lesson error:", error);

    return NextResponse.json(
      { error: "Failed to load lesson." },
      { status: 500 },
    );
  }
}
