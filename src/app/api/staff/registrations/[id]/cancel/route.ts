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

    if (reg.status === "checked_in") {
      return NextResponse.json(
        { error: "Checked-in registrations cannot be cancelled." },
        { status: 400 }
      );
    }

    if (reg.status === "cancelled") {
      return NextResponse.json(
        { error: "This registration is already cancelled." },
        { status: 400 }
      );
    }

    const updated = await prisma.registration.update({
      where: { id },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
      },
    });

    await recordAuditLog({
      staffUserId: staff.id,
      action: "registration_cancelled",
      targetId: updated.id,
      details: `Cancelled registration ${updated.ticketCode} (${updated.fullName}) for "${reg.event.title}"`,
    });

    return NextResponse.json({ registration: updated });
  } catch (error) {
    console.error("POST /api/staff/registrations/[id]/cancel error:", error);
    return NextResponse.json(
      { error: "Failed to cancel registration." },
      { status: 500 }
    );
  }
}
