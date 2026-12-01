import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { checkInSchema } from "@/lib/validation";
import { formatManilaDate, formatManilaDateTime, isEventDayInManila } from "@/lib/time";
import { recordAuditLog } from "@/lib/audit";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

async function getLiveCounts(eventId: string) {
  const [checkedInCount, registeredCount] = await Promise.all([
    prisma.registration.count({ where: { eventId, status: "checked_in" } }),
    prisma.registration.count({
      where: { eventId, status: { in: ["confirmed", "checked_in"] } },
    }),
  ]);
  return { checkedInCount, registeredCount };
}

export async function POST(req: NextRequest) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = checkRateLimit({
    key: `checkin:${staff.id}:${getClientIp(req)}`,
    limit: 90,
    windowMs: 60_000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      {
        outcome: "invalid",
        message: "Too many check-in requests",
        detail: `Please wait ${rl.retryAfterSeconds}s before scanning again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await req.json();
    const parsed = checkInSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          outcome: "invalid",
          message: parsed.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 }
      );
    }

    const { eventId } = parsed.data;
    const ticketCode = parsed.data.ticketCode.trim().toUpperCase();

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    if (!event) {
      return NextResponse.json(
        { outcome: "invalid", message: "Selected event not found." },
        { status: 404 }
      );
    }

    // Check 1: Does the ticket code exist for THIS event?
    const registration = await prisma.registration.findFirst({
      where: { ticketCode, eventId },
    });

    if (!registration) {
      const counts = await getLiveCounts(eventId);
      return NextResponse.json({
        outcome: "invalid",
        message: "Invalid ticket",
        detail: "Ticket code was not found or belongs to a different event.",
        ...counts,
      });
    }

    // Check 2: Ticket status
    if (registration.status === "checked_in") {
      const counts = await getLiveCounts(eventId);
      return NextResponse.json({
        outcome: "already_checked_in",
        message: "Already checked in",
        attendeeName: registration.fullName,
        ticketCode: registration.ticketCode,
        checkedInAt: registration.checkedInAt?.toISOString() ?? null,
        detail: registration.checkedInAt
          ? `First checked in at ${formatManilaDateTime(registration.checkedInAt)}`
          : "This ticket has already been checked in.",
        ...counts,
      });
    }

    if (registration.status === "waitlisted") {
      const counts = await getLiveCounts(eventId);
      return NextResponse.json({
        outcome: "not_confirmed",
        message: "On waitlist — not confirmed",
        attendeeName: registration.fullName,
        ticketCode: registration.ticketCode,
        detail:
          "This attendee is still on the waitlist and does not have a confirmed spot.",
        ...counts,
      });
    }

    if (registration.status === "cancelled") {
      const counts = await getLiveCounts(eventId);
      return NextResponse.json({
        outcome: "not_confirmed",
        message: "Cancelled",
        attendeeName: registration.fullName,
        ticketCode: registration.ticketCode,
        detail: "This registration has been cancelled.",
        ...counts,
      });
    }

    if (!isEventDayInManila(event.startsAt, event.endsAt)) {
      const counts = await getLiveCounts(eventId);
      return NextResponse.json({
        outcome: "not_confirmed",
        message: "Not event day",
        attendeeName: registration.fullName,
        ticketCode: registration.ticketCode,
        detail: `Check-in is only available on the event day (${formatManilaDate(event.startsAt)}).`,
        ...counts,
      });
    }

    // Atomic conditional update so simultaneous scans on two devices only succeed once
    const now = new Date();
    const updated = await prisma.registration.updateMany({
      where: {
        id: registration.id,
        status: "confirmed",
      },
      data: {
        status: "checked_in",
        checkedInAt: now,
        checkedInById: staff.id,
      },
    });

    if (updated.count === 0) {
      const fresh = await prisma.registration.findUnique({
        where: { id: registration.id },
      });
      const counts = await getLiveCounts(eventId);
      return NextResponse.json({
        outcome: "already_checked_in",
        message: "Already checked in",
        attendeeName: registration.fullName,
        ticketCode: registration.ticketCode,
        checkedInAt: fresh?.checkedInAt?.toISOString() ?? now.toISOString(),
        detail: fresh?.checkedInAt
          ? `First checked in at ${formatManilaDateTime(fresh.checkedInAt)}`
          : "This ticket was just checked in on another device.",
        ...counts,
      });
    }

    await recordAuditLog({
      staffUserId: staff.id,
      action: "check_in",
      targetId: registration.id,
      details: `Checked in ${registration.fullName} (${registration.ticketCode}) for "${event.title}"`,
    });

    const counts = await getLiveCounts(eventId);
    return NextResponse.json({
      outcome: "checked_in",
      message: "Checked in",
      attendeeName: registration.fullName,
      ticketCode: registration.ticketCode,
      checkedInAt: now.toISOString(),
      detail: `${registration.fullName} checked in at ${formatManilaDateTime(now)}`,
      ...counts,
    });
  } catch (error) {
    console.error("POST /api/staff/checkin error:", error);
    return NextResponse.json(
      { outcome: "invalid", message: "Check-in failed. Please try again." },
      { status: 500 }
    );
  }
}
