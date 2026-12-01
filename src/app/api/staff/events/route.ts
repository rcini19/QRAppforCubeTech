import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { eventFormSchema } from "@/lib/validation";
import { parseManilaDateTime } from "@/lib/time";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const events = await prisma.event.findMany({
    orderBy: { startsAt: "asc" },
    include: {
      registrations: { select: { status: true } },
    },
  });

  return NextResponse.json({
    events: events.map((ev) => ({
      id: ev.id,
      title: ev.title,
      description: ev.description,
      venue: ev.venue,
      startsAt: ev.startsAt.toISOString(),
      endsAt: ev.endsAt.toISOString(),
      capacity: ev.capacity,
      status: ev.status,
      counts: {
        confirmed: ev.registrations.filter((r) => r.status === "confirmed").length,
        checkedIn: ev.registrations.filter((r) => r.status === "checked_in").length,
        waitlisted: ev.registrations.filter((r) => r.status === "waitlisted").length,
        cancelled: ev.registrations.filter((r) => r.status === "cancelled").length,
      },
    })),
  });
}

export async function POST(req: NextRequest) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (staff.role !== "organizer") {
    return NextResponse.json(
      { error: "Forbidden: Only organizers can create events." },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = eventFormSchema.safeParse(body);

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      return NextResponse.json(
        { error: "Please fix the highlighted fields.", fieldErrors },
        { status: 400 }
      );
    }

    const { title, description, venue, date, startTime, endTime, capacity, status } =
      parsed.data;

    const startsAt = parseManilaDateTime(date, startTime);
    const endsAt = parseManilaDateTime(date, endTime);

    if (endsAt.getTime() <= startsAt.getTime()) {
      return NextResponse.json(
        {
          error: "End time must be after start time.",
          fieldErrors: { endTime: "End time must be after start time." },
        },
        { status: 400 }
      );
    }

    const event = await prisma.event.create({
      data: {
        title,
        description,
        venue,
        startsAt,
        endsAt,
        capacity,
        status,
      },
    });

    await recordAuditLog({
      staffUserId: staff.id,
      action: "event_created",
      targetId: event.id,
      details: `Created event "${event.title}" (capacity: ${event.capacity}, status: ${event.status})`,
    });

    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    console.error("POST /api/staff/events error:", error);
    return NextResponse.json(
      { error: "Failed to create event." },
      { status: 500 }
    );
  }
}
