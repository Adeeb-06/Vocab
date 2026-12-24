import { NextRequest, NextResponse, connection } from "next/server";
import { Prisma } from "@prisma/client";
import { requireApiRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { addDhakaCalendarDays, getDhakaDateKey } from "@/lib/student/dhaka-date";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = Math.min(50, Math.max(10, Number(params.get("pageSize")) || 20));
  const search = params.get("search")?.trim() ?? "";
  const where: Prisma.UserWhereInput = {
    role: "user",
    ...(search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ],
    } : {}),
  };

  try {
    const activeSince = getDhakaDateKey(addDhakaCalendarDays(new Date(), -6));
    const [users, total, totalStudents, activeLast7Days] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          createdAt: true,
          _count: { select: { lessonProgress: true, wordProgress: true } },
          dailyLearningActivities: {
            where: { dateKey: { gte: activeSince }, learningSeconds: { gt: 0 } },
            orderBy: { dateKey: "desc" },
            take: 1,
            select: { dateKey: true },
          },
        },
      }),
      prisma.user.count({ where }),
      prisma.user.count({ where: { role: "user" } }),
      prisma.user.count({
        where: {
          role: "user",
          dailyLearningActivities: { some: { dateKey: { gte: activeSince }, learningSeconds: { gt: 0 } } },
        },
      }),
    ]);

    return NextResponse.json({
      users: users.map((user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        image: user.image,
        createdAt: user.createdAt.toISOString(),
        lessonCount: user._count.lessonProgress,
        trackedWordCount: user._count.wordProgress,
        lastActiveDate: user.dailyLearningActivities[0]?.dateKey ?? null,
      })),
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
      summary: { totalStudents, activeLast7Days },
    });
  } catch (error) {
    console.error("GET ADMIN USERS ERROR:", error);
    return NextResponse.json({ message: "Could not load students." }, { status: 500 });
  }
}
