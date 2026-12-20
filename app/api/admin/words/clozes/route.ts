import { NextRequest, NextResponse, connection } from "next/server";
import { ClozePattern, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

const VALID_PATTERNS = Object.values(ClozePattern);

function parseBoolean(value: string | null): boolean | undefined {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    // ----------------------------------
    // Authentication
    // ----------------------------------

    const auth = await requireRole(request, "admin");

    if (!auth.ok) {
      return auth.response;
    }

    // ----------------------------------
    // Query parameters
    // ----------------------------------

    const { searchParams } = new URL(request.url);

    const pageParam = Number(searchParams.get("page"));
    const limitParam = Number(searchParams.get("limit"));

    const page =
      Number.isInteger(pageParam) && pageParam > 0
        ? pageParam
        : DEFAULT_PAGE;

    const limit =
      Number.isInteger(limitParam) && limitParam > 0
        ? Math.min(limitParam, MAX_LIMIT)
        : DEFAULT_LIMIT;

    const skip = (page - 1) * limit;

    const isActive = parseBoolean(searchParams.get("isActive"));
    const isVerified = parseBoolean(searchParams.get("isVerified"));

    const wordIsVerified = parseBoolean(
      searchParams.get("wordVerified") ??
        searchParams.get("wordIsVerified")
    );

    // New filter:
    // Only return clozes whose word belongs to a lesson.
    const inLesson = parseBoolean(searchParams.get("inLesson"));

    const search = searchParams.get("search")?.trim() ?? "";

    const patternParam = searchParams.get("pattern");

    // ----------------------------------
    // Validate pattern
    // ----------------------------------

    if (
      patternParam &&
      !VALID_PATTERNS.includes(patternParam as ClozePattern)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid cloze pattern.",
        },
        { status: 400 }
      );
    }

    const pattern = patternParam
      ? (patternParam as ClozePattern)
      : undefined;

    // ----------------------------------
    // Build Prisma filters
    // ----------------------------------

    const wordFilter: Prisma.WordWhereInput = {
      ...(wordIsVerified !== undefined && {
        isVerified: wordIsVerified,
      }),

      ...(inLesson === true && {
        listItems: {
          some: {
            lessonId: {
              not: null,
            },
          },
        },
      }),

      ...(inLesson === false && {
        listItems: {
          none: {
            lessonId: {
              not: null,
            },
          },
        },
      }),
    };

    const where: Prisma.WordClozeWhereInput = {
      ...(isActive !== undefined && {
        isActive,
      }),

      ...(isVerified !== undefined && {
        isVerified,
      }),

      ...(pattern && {
        pattern,
      }),

      // Parent word filters
      ...((wordIsVerified !== undefined || inLesson !== undefined) && {
        word: {
          is: wordFilter,
        },
      }),

      // Search across cloze, word, sense and example fields
      ...(search && {
        OR: [
          {
            prompt: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            answerText: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            acceptedAnswers: {
              has: search.toLowerCase(),
            },
          },
          {
            explanation: {
              contains: search,
              mode: "insensitive",
            },
          },
          {
            word: {
              is: {
                word: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            },
          },
          {
            sense: {
              is: {
                meaningEn: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            },
          },
          {
            sense: {
              is: {
                meaningBn: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            },
          },
          {
            sense: {
              is: {
                synonyms: {
                  has: search.toLowerCase(),
                },
              },
            },
          },
          {
            sense: {
              is: {
                collocations: {
                  has: search.toLowerCase(),
                },
              },
            },
          },
          {
            example: {
              is: {
                sentence: {
                  contains: search,
                  mode: "insensitive",
                },
              },
            },
          },
        ],
      }),
    };

    // ----------------------------------
    // Fetch clozes and total count
    // ----------------------------------

    const [clozes, total] = await Promise.all([
      prisma.wordCloze.findMany({
        where,

        skip,
        take: limit,

        orderBy: {
          createdAt: "desc",
        },

        include: {
          word: {
            select: {
              id: true,
              word: true,
              difficulty: true,
              isActive: true,
              isVerified: true,

              // Wordlist and lesson information
              listItems: {
                select: {
                  id: true,
                  wordListId: true,
                  lessonId: true,
                  order: true,
                  lessonOrder: true,

                  wordList: {
                    select: {
                      id: true,
                      title: true,
                      slug: true,
                    },
                  },

                  lesson: {
                    select: {
                      id: true,
                      title: true,
                      lessonNumber: true,
                      status: true,
                    },
                  },
                },
              },
            },
          },

          sense: {
            select: {
              id: true,
              partOfSpeech: true,
              meaningEn: true,
              meaningBn: true,
              synonyms: true,
              antonyms: true,
              collocations: true,
            },
          },

          example: {
            select: {
              id: true,
              sentence: true,
            },
          },
        },
      }),

      prisma.wordCloze.count({
        where,
      }),
    ]);

    // ----------------------------------
    // Response
    // ----------------------------------

    const totalPages = Math.ceil(total / limit);

    return NextResponse.json({
      success: true,

      data: clozes,

      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    console.error("GET ADMIN CLOZES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch clozes.",
      },
      { status: 500 }
    );
  }
}