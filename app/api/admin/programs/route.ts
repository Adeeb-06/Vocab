
import { NextRequest, NextResponse, connection } from "next/server";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const MAX_TITLE_LENGTH = 100;

const programInclude = {
  megaExam: { select: { id: true, title: true, status: true, questions: { select: { id: true } } } },
  lessons: {
    orderBy: { order: "asc" as const },
    include: {
      lesson: {
        select: {
          id: true,
          title: true,
          lessonNumber: true,
          status: true,
          wordList: {
            select: { title: true },
          },
        },
      },
    },
  },
};

function parsePayload(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return null;
  }

  const payload = body as Record<string, unknown>;
  const title =
    typeof payload.title === "string" ? payload.title.trim() : "";
  const lessonIds = payload.lessonIds;

  if (!title || title.length > MAX_TITLE_LENGTH) return null;

  if (
    !Array.isArray(lessonIds) ||
    lessonIds.length === 0 ||
    lessonIds.length > 100
  ) {
    return null;
  }

  if (
    !lessonIds.every(
      (id) => typeof id === "string" && OBJECT_ID.test(id),
    )
  ) {
    return null;
  }

  if (new Set(lessonIds).size !== lessonIds.length) return null;

  return {
    title,
    lessonIds: lessonIds as string[],
  };
}

function isUniqueConflict(error: unknown) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "P2002",
  );
}

// GET: Fetch programs and available existing lessons
export async function GET(request: NextRequest) {
  await connection();

  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  try {
    const [programs, lessons, memberships] = await Promise.all([
      prisma.program.findMany({
        orderBy: { createdAt: "desc" },
        include: programInclude,
      }),

      prisma.lesson.findMany({
        orderBy: [
          { wordListId: "asc" },
          { lessonNumber: "asc" },
        ],
        select: {
          id: true,
          title: true,
          lessonNumber: true,
          status: true,
          wordList: {
            select: { title: true },
          },
        },
      }),

      prisma.programLesson.findMany({
        select: { lessonId: true },
      }),
    ]);

    const assignedLessonIds = new Set(
      memberships.map((item) => item.lessonId),
    );

    const availableLessons = lessons.filter(
      (lesson) => !assignedLessonIds.has(lesson.id),
    );

    return NextResponse.json({
      programs,
      availableLessons,
    });
  } catch (error) {
    console.error("GET ADMIN PROGRAMS ERROR:", error);

    return NextResponse.json(
      { message: "Could not load programs." },
      { status: 500 },
    );
  }
}

// POST: Create a program
export async function POST(request: NextRequest) {
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  const payload = parsePayload(
    await request.json().catch(() => null),
  );

  if (!payload) {
    return NextResponse.json(
      { message: "Add a title and select at least one lesson." },
      { status: 400 },
    );
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      // Verify that all selected lessons exist.
      const lessons = await tx.lesson.findMany({
        where: {
          id: { in: payload.lessonIds },
        },
        select: { id: true },
      });

      if (lessons.length !== payload.lessonIds.length) {
        throw new Error("LESSON_SELECTION_CHANGED");
      }

      // Prevent assigning lessons to multiple programs.
      const assigned = await tx.programLesson.findMany({
        where: {
          lessonId: { in: payload.lessonIds },
        },
        select: { lessonId: true },
      });

      if (assigned.length > 0) {
        throw new Error("LESSON_SELECTION_CHANGED");
      }

      return tx.program.create({
        data: {
          title: payload.title,
          lessons: {
            create: payload.lessonIds.map((lessonId, index) => ({
              order: index + 1,
              lesson: {
                connect: { id: lessonId },
              },
            })),
          },
        },
        include: programInclude,
      });
    });

    return NextResponse.json(
      {
        message: "Program created.",
        program: created,
      },
      { status: 201 },
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "LESSON_SELECTION_CHANGED"
    ) {
      return NextResponse.json(
        {
          message:
            "One or more lessons are no longer available. Refresh and try again.",
        },
        { status: 409 },
      );
    }

    if (isUniqueConflict(error)) {
      return NextResponse.json(
        {
          message:
            "A selected lesson was added to another program. Refresh and try again.",
        },
        { status: 409 },
      );
    }

    console.error("CREATE ADMIN PROGRAM ERROR:", error);

    return NextResponse.json(
      { message: "Could not create the program." },
      { status: 500 },
    );
  }
}

// PATCH: Update an existing program
export async function PATCH(request: NextRequest) {
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);

  const programId =
    body &&
    typeof body === "object" &&
    "id" in body &&
    typeof body.id === "string"
      ? body.id
      : "";

  const payload = parsePayload(body);

  if (!OBJECT_ID.test(programId) || !payload) {
    return NextResponse.json(
      {
        message: "Add a valid program, title, and at least one lesson.",
      },
      { status: 400 },
    );
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.program.findUnique({
        where: { id: programId },
        select: { id: true },
      });

      if (!existing) {
        throw new Error("PROGRAM_NOT_FOUND");
      }

      // Check that all selected lessons exist.
      const lessons = await tx.lesson.findMany({
        where: {
          id: { in: payload.lessonIds },
        },
        select: { id: true },
      });

      if (lessons.length !== payload.lessonIds.length) {
        throw new Error("LESSON_SELECTION_CHANGED");
      }

      // Check existing program assignments.
      const memberships = await tx.programLesson.findMany({
        where: {
          lessonId: { in: payload.lessonIds },
        },
        select: {
          lessonId: true,
          programId: true,
        },
      });

      // A lesson can belong to this program, but not another.
      const assignedToAnotherProgram = memberships.some(
        (item) => item.programId !== programId,
      );

      if (assignedToAnotherProgram) {
        throw new Error("LESSON_SELECTION_CHANGED");
      }

      // Replace this program's lesson ordering.
      await tx.programLesson.deleteMany({
        where: { programId },
      });

      return tx.program.update({
        where: { id: programId },
        data: {
          title: payload.title,
          lessons: {
            create: payload.lessonIds.map((lessonId, index) => ({
              order: index + 1,
              lesson: {
                connect: { id: lessonId },
              },
            })),
          },
        },
        include: programInclude,
      });
    });

    return NextResponse.json({
      message: "Program updated.",
      program: updated,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "PROGRAM_NOT_FOUND"
    ) {
      return NextResponse.json(
        { message: "Program not found." },
        { status: 404 },
      );
    }

    if (
      error instanceof Error &&
      error.message === "LESSON_SELECTION_CHANGED"
    ) {
      return NextResponse.json(
        {
          message:
            "One or more lessons are no longer available. Refresh and try again.",
        },
        { status: 409 },
      );
    }

    if (isUniqueConflict(error)) {
      return NextResponse.json(
        {
          message:
            "A selected lesson was added to another program. Refresh and try again.",
        },
        { status: 409 },
      );
    }

    console.error("UPDATE ADMIN PROGRAM ERROR:", error);

    return NextResponse.json(
      { message: "Could not update the program." },
      { status: 500 },
    );
  }
}
