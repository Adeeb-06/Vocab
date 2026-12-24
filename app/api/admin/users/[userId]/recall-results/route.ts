import { NextRequest, NextResponse, connection } from "next/server";
import { ObjectId } from "mongodb";
import { requireApiRole } from "@/lib/auth";
import { getAudioDatabase } from "@/lib/mongodb-audio";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 20;
type RecallAggregate = { sessions: Array<{ _id: string; questionCount: number; correctCount: number; completedAt: Date }>; total: Array<{ count: number }> };

export async function GET(request: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  await connection();
  const auth = await requireApiRole(request, "admin");
  if (!auth.ok) return auth.response;
  const { userId } = await params;
  if (!/^[a-f\d]{24}$/i.test(userId)) return NextResponse.json({ message: "Invalid student ID." }, { status: 400 });
  const page = Number(request.nextUrl.searchParams.get("page") ?? 1);
  if (!Number.isInteger(page) || page < 1) return NextResponse.json({ message: "Invalid page." }, { status: 400 });
  try {
    const user = await prisma.user.findUnique({ where: { id: userId, role: "user" }, select: { id: true, name: true } });
    if (!user) return NextResponse.json({ message: "Student not found." }, { status: 404 });
    const database = await getAudioDatabase();
    const collection = database.collection("user_answer_attempts");
    const [aggregate] = await collection.aggregate<RecallAggregate>([
      { $match: { userId: new ObjectId(userId), questionType: "ACTIVE_RECALL_CLOZE" } },
      { $addFields: { dateKey: { $dateToString: { date: "$answeredAt", format: "%Y-%m-%d", timezone: "Asia/Dhaka" } } } },
      { $group: { _id: "$dateKey", questionCount: { $sum: 1 }, correctCount: { $sum: { $cond: [{ $eq: ["$isCorrect", true] }, 1, 0] } }, completedAt: { $max: "$answeredAt" } } },
      { $sort: { _id: -1 } },
      { $facet: { sessions: [{ $skip: (page - 1) * PAGE_SIZE }, { $limit: PAGE_SIZE }], total: [{ $count: "count" }] } },
    ]).toArray();
    const total = aggregate?.total[0]?.count ?? 0;
    const sessions = (aggregate?.sessions ?? []).map((row) => ({ dateKey: row._id, questionCount: row.questionCount, correctCount: row.correctCount, accuracy: row.questionCount ? Math.round(row.correctCount / row.questionCount * 100) : 0, completedAt: row.completedAt.toISOString() }));
    return NextResponse.json({ student: user, sessions, pagination: { page, pageSize: PAGE_SIZE, total, totalPages: Math.ceil(total / PAGE_SIZE) } });
  } catch (error) {
    console.error("GET ADMIN STUDENT RECALL RESULTS ERROR:", error);
    return NextResponse.json({ message: "Could not load active recall results." }, { status: 500 });
  }
}
