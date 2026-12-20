import { NextRequest, NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";
import { LessonStatus, Prisma } from "@prisma/client";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const wordListId = searchParams.get("wordListId")?.trim() || "all";
    const statusParam =
      searchParams.get("status")?.trim().toUpperCase() || "ALL";
    const sortBy = searchParams.get("sortBy")?.trim() || "newest";

    const where: Prisma.LessonWhereInput = {};

    // Word list filter
    if (
      wordListId &&
      wordListId !== "all" &&
      /^[a-f\d]{24}$/i.test(wordListId)
    ) {
      where.wordListId = wordListId;
    }

    // Status filter
    if (statusParam === "PUBLISHED" || statusParam === "DRAFT") {
      where.status = statusParam as LessonStatus;
    }

    // Search filter (by lesson title or parent word list title)
    if (search) {
      where.OR = [
        {
          title: {
            contains: search,
            mode: "insensitive",
          },
        },
        {
          wordList: {
            is: {
              title: {
                contains: search,
                mode: "insensitive",
              },
            },
          },
        },
      ];
    }

    // Sorting
    let orderBy: Prisma.LessonOrderByWithRelationInput | Prisma.LessonOrderByWithRelationInput[] = { createdAt: "desc" };
    if (sortBy === "oldest") {
      orderBy = { createdAt: "asc" };
    } else if (sortBy === "number_asc") {
      orderBy = [{ wordListId: "asc" }, { lessonNumber: "asc" }];
    } else if (sortBy === "number_desc") {
      orderBy = [{ wordListId: "asc" }, { lessonNumber: "desc" }];
    }

    const lessons = await prisma.lesson.findMany({
      where,
      orderBy,
      include: {
        wordList: {
          select: {
            id: true,
            title: true,
            slug: true,
          },
        },
        items: {
          orderBy: {
            lessonOrder: "asc",
          },
          include: {
            word: {
              select: {
                id: true,
                word: true,
                difficulty: true,
                senses: {
                  take: 1,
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
    });

    const formattedLessons = lessons.map((lesson) => ({
      id: lesson.id,
      lessonNumber: lesson.lessonNumber,
      title: lesson.title,
      description: lesson.description,
      status: lesson.status,
      createdAt: lesson.createdAt.toISOString(),
      updatedAt: lesson.updatedAt.toISOString(),
      wordList: {
        id: lesson.wordList.id,
        title: lesson.wordList.title,
        slug: lesson.wordList.slug,
      },
      wordCount: lesson.items.length,
      words: lesson.items.map((item) => ({
        id: item.word.id,
        word: item.word.word,
        difficulty: item.word.difficulty,
        partOfSpeech: item.word.senses[0]?.partOfSpeech || null,
        meaningEn: item.word.senses[0]?.meaningEn || null,
        meaningBn: item.word.senses[0]?.meaningBn || null,
      })),
    }));

    return NextResponse.json({
      success: true,
      lessons: formattedLessons,
      total: formattedLessons.length,
    });
  } catch (error) {
    console.error("GET ADMIN LESSONS ERROR:", error);
    return NextResponse.json(
      { message: "Failed to fetch lessons." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { id, status, title } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { message: "Lesson ID is required." },
        { status: 400 },
      );
    }

    const dataToUpdate: Prisma.LessonUpdateInput = {};

    if (status) {
      const normalizedStatus = String(status).toUpperCase();
      if (normalizedStatus !== "DRAFT" && normalizedStatus !== "PUBLISHED") {
        return NextResponse.json(
          { message: "Invalid status value." },
          { status: 400 },
        );
      }
      dataToUpdate.status = normalizedStatus as LessonStatus;
    }

    if (title && typeof title === "string" && title.trim()) {
      dataToUpdate.title = title.trim();
    }

    const updated = await prisma.lesson.update({
      where: { id },
      data: dataToUpdate,
      select: {
        id: true,
        title: true,
        status: true,
      },
    });

    return NextResponse.json({
      message: `Lesson status updated to ${updated.status}.`,
      lesson: updated,
    });
  } catch (error) {
    console.error("PATCH ADMIN LESSON ERROR:", error);
    return NextResponse.json(
      { message: "Failed to update lesson." },
      { status: 500 },
    );
  }
}


export async function DELETE(request: NextRequest) {
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json(
        { message: "Valid lesson ID is required." },
        { status: 400 },
      );
    }

    const deleted = await prisma.$transaction(
      async (tx) => {
        // Confirm the lesson exists.
        const lesson = await tx.lesson.findUnique({
          where: { id },
          select: { id: true },
        });

        if (!lesson) return false;

        // 1. Return words to the word-list pool.
        // Preserve WordListItem and its Word relationship.
        await tx.wordListItem.updateMany({
          where: { lessonId: id },
          data: {
            lessonId: null,
            lessonOrder: null,
          },
        });

        // 2. Permanently delete all student attempts
        // associated with this lesson.
        await tx.userAnswerAttempt.deleteMany({
          where: { lessonId: id },
        });

        // 3. Delete all student progress and saved lessonState.
        await tx.userLessonProgress.deleteMany({
          where: { lessonId: id },
        });

        // 4. Permanently delete the lesson itself.
        await tx.lesson.delete({
          where: { id },
        });

        return true;
      },
      {
        maxWait: 10_000,
        timeout: 20_000,
      },
    );

    if (!deleted) {
      return NextResponse.json(
        { message: "Lesson not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Lesson and all lesson-specific student data deleted. Words and global learning progress were preserved.",
    });
  } catch (error) {
    console.error("DELETE ADMIN LESSON ERROR:", error);

    return NextResponse.json(
      { message: "Failed to delete lesson. No partial deletion was committed." },
      { status: 500 },
    );
  }
}

