
import { NextRequest, NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";

const MAX_PAGE_SIZE = 50;

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const params = request.nextUrl.searchParams;

    const difficulty = params.get("difficulty") || "all";
    const search = params.get("search")?.trim() ?? "";
    const letter = params.get("letter")?.trim().toLowerCase() ?? "all";

    const page = Math.max(
      1,
      Number(params.get("page")) || 1
    );

    const pageSize = Math.min(
      MAX_PAGE_SIZE,
      Math.max(1, Number(params.get("pageSize")) || 20)
    );

    // Build combined word filters
    const wordConditions = [];

    // Search by complete word or partial text
    if (search) {
      wordConditions.push({
        word: {
          contains: search,
          mode: "insensitive" as const,
        },
      });
    }

    // Filter by first letter (a-z only)
    if (letter !== "all" && /^[a-z]$/.test(letter)) {
      wordConditions.push({
        word: {
          startsWith: letter,
          mode: "insensitive" as const,
        },
      });
    }

    // Build Prisma where condition
    const where = {
      isVerified: true,
      isActive: true,
      clozes: { some: { isVerified: true } },

      listItems: {
        none: {},
      },

      ...(wordConditions.length > 0
        ? {
            AND: wordConditions,
          }
        : {}),

      ...( ["0", "1", "2"].includes(difficulty)
        ? {
            difficulty: Number(difficulty),
          }
        : {}),
    };

    // Fetch words and total count simultaneously
    const [words, total] = await Promise.all([
      prisma.word.findMany({
        where,
        orderBy: {
          word: "asc",
        },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          word: true,
          difficulty: true,
          senses: {
            take: 1,
            orderBy: {
              createdAt: "asc",
            },
            select: {
              partOfSpeech: true,
              meaningEn: true,
              meaningBn: true,
            },
          },
        },
      }),

      prisma.word.count({ where }),
    ]);

    return NextResponse.json({
      words: words.map((word) => ({
        wordId: word.id,
        word: word.word,
        difficulty: word.difficulty,
        senses: word.senses,
      })),

      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });

  } catch (error) {
    console.error("Fetch verified words error:", error);

    return NextResponse.json(
      { message: "Could not load verified words." },
      { status: 500 }
    );
  }
}
