import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const reg = await prisma.registration.findUnique({
      where: { id },
      include: { event: { select: { title: true } } },
    });

    if (!reg) {
      return NextResponse.json(
        { error: "Registration not found." },
        { status: 404 }
      );
    }

    if (reg.status !== "checked_in") {
      return NextResponse.json(
        { error: "This attendee is not currently checked in." },
        { status: 400 }
      );
    }

    const updated = await prisma.registration.update({
      where: { id },
      data: {
        status: "confirmed",
        checkedInAt: null,
        checkedInById: null,
      },
    });

    await recordAuditLog({
      staffUserId: staff.id,
      action: "undo_check_in",
      targetId: updated.id,
      details: `Undid check-in for ${updated.fullName} (${updated.ticketCode}) at "${reg.event.title}"`,
    });

    return NextResponse.json({
      registration: updated,
      undoneBy: staff.name,
      undoneAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("POST /api/staff/registrations/[id]/undo-checkin error:", error);
    return NextResponse.json(
      { error: "Failed to undo check-in." },
      { status: 500 }
    );
  }
}
