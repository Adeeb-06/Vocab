
import { NextRequest, NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiRole } from "@/lib/auth";

function escapeString(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
}

export async function GET(request: NextRequest) {
  await connection();
  try {
    const auth = await requireApiRole(request, "admin");

    if (!auth.ok) {
      return auth.response;
    }

    const words = await prisma.word.findMany({
      where: {
        isVerified: true,
        clozes: {
          none: {},
        },
        listItems: {
          some: {},
        },
      },
      select: {
        id: true,
        word: true,
        senses: {
          select: {
            id: true,
            partOfSpeech: true,
            meaningEn: true,
            meaningBn: true,
          },
        },
      },
      orderBy: {
        word: "asc",
      },
    });

    const results = words.flatMap((word) =>
      word.senses.map((sense) => ({
        partOfSpeech: sense.partOfSpeech,
        meaningEn: sense.meaningEn,
        meaningBn: sense.meaningBn,
        word: word.word,
        wordId: word.id,
        senseId: sense.id,
      }))
    );

    const output = `[\n${results.map((item) => `  {
    partOfSpeech: '${escapeString(item.partOfSpeech)}',
    meaningEn: '${escapeString(item.meaningEn)}',
    meaningBn: '${escapeString(item.meaningBn)}',
    word: '${escapeString(item.word)}',
    wordId: ObjectId('${item.wordId}'),
    senseId: ObjectId('${item.senseId}')
  }`).join(",\n")}\n]`;

    return new NextResponse(output, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  } catch (error) {
    console.error("MISSING CLOZES ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch missing clozes.",
      },
      { status: 500 }
    );
  }
}
