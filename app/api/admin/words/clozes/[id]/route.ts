
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRole(request, "admin");

    if (!auth.ok) {
      return auth.response;
    }

    const { id } = await params;

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid cloze ID" },
        { status: 400 }
      );
    }

    const body = await request.json();

    if (
      typeof body.isVerified !== "boolean" &&
      typeof body.isActive !== "boolean"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Provide a boolean isVerified or isActive value.",
        },
        { status: 400 }
      );
    }

    const existing = await prisma.wordCloze.findUnique({
      where: { id },
      select: { isVerified: true, isActive: true },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, message: "Cloze not found." },
        { status: 404 }
      );
    }

    const isVerified =
      typeof body.isVerified === "boolean"
        ? body.isVerified
        : existing.isVerified;
    const isActive =
      typeof body.isActive === "boolean"
        ? body.isActive
        : typeof body.isVerified === "boolean"
          ? body.isVerified
          : existing.isActive;

    if (isActive && !isVerified) {
      return NextResponse.json(
        { success: false, message: "Verify a cloze before activating it." },
        { status: 400 }
      );
    }

    const cloze = await prisma.wordCloze.update({
      where: { id },
      data: {
        isVerified,
        isActive,
      },
      select: {
        id: true,
        isVerified: true,
        isActive: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: isActive
        ? "Cloze verified and activated successfully"
        : "Cloze deactivated successfully",
      data: cloze,
    });
  } catch (error) {
    console.error("UPDATE CLOZE ERROR:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update cloze",
      },
      { status: 500 }
    );
  }
}
