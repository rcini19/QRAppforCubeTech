import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ticketLookupSchema } from "@/lib/validation";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ticketLookupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    const { ticketCode, contact } = parsed.data;
    const normalizedContact = contact.trim().toLowerCase();

    const registration = await prisma.registration.findUnique({
      where: { ticketCode },
      include: { event: { select: { title: true } } },
    });

    if (
      !registration ||
      (registration.email.toLowerCase() !== normalizedContact &&
        registration.mobile.trim() !== contact.trim())
    ) {
      return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    }

    if (registration.status === "checked_in") {
      return NextResponse.json(
        { error: "Checked-in registrations cannot be cancelled." },
        { status: 400 }
      );
    }

    if (registration.status === "cancelled") {
      return NextResponse.json(
        { error: "This registration is already cancelled." },
        { status: 400 }
      );
    }

    const updated = await prisma.registration.update({
      where: { id: registration.id },
      data: {
        status: "cancelled",
        cancelledAt: new Date(),
      },
    });

    await recordAuditLog({
      staffUserId: null,
      action: "registration_cancelled",
      targetId: updated.id,
      details: `Attendee self-cancelled ${updated.ticketCode} (${updated.fullName}) for "${registration.event.title}"`,
    });

    return NextResponse.json({
      ok: true,
      status: updated.status,
    });
  } catch (error) {
    console.error("POST /api/tickets/cancel error:", error);
    return NextResponse.json(
      { error: "Failed to cancel registration." },
      { status: 500 }
    );
  }
}
