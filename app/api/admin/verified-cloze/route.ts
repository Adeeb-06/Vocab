
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const words = await prisma.word.findMany({
      where: {
        isVerified: true,
        clozes: {
          none: {},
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

    const output = words.flatMap((word) =>
      word.senses.map(
        (sense) => `{
    partOfSpeech: '${sense.partOfSpeech}',
    meaningEn: '${sense.meaningEn.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}',
    meaningBn: '${sense.meaningBn.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}',
    word: '${word.word.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}',
    wordId: ObjectId('${word.id}'),
    senseId: ObjectId('${sense.id}')
  }`
      )
    );

    return new Response(output.join(",\n"), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
    },
    });
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch words" },
      { status: 500 }
    );
  }
}
