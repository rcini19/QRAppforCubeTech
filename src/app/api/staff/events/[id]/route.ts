import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { eventFormSchema } from "@/lib/validation";
import { parseManilaDateTime } from "@/lib/time";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (staff.role !== "organizer") {
    return NextResponse.json(
      { error: "Forbidden: Only organizers can edit events." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const body = await req.json();

    // Quick status-only update (e.g. Close or Publish)
    if (body.statusOnly && ["draft", "published", "closed"].includes(body.status)) {
      const updated = await prisma.event.update({
        where: { id },
        data: { status: body.status },
      });
      await recordAuditLog({
        staffUserId: staff.id,
        action: body.status === "closed" ? "event_closed" : "event_edited",
        targetId: updated.id,
        details: `Changed status of "${updated.title}" to ${updated.status}`,
      });
      return NextResponse.json({ event: updated });
    }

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

    // Cannot lower capacity below current confirmed + checked_in count
    const registeredCount = await prisma.registration.count({
      where: {
        eventId: id,
        status: { in: ["confirmed", "checked_in"] },
      },
    });

    if (capacity < registeredCount) {
      return NextResponse.json(
        {
          error: `Capacity cannot be lower than the ${registeredCount} attendee(s) already registered.`,
          fieldErrors: {
            capacity: `Must be at least ${registeredCount} (already registered).`,
          },
        },
        { status: 400 }
      );
    }

    const updated = await prisma.event.update({
      where: { id },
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
      action: status === "closed" && existing.status !== "closed" ? "event_closed" : "event_edited",
      targetId: updated.id,
      details: `Updated event "${updated.title}" (capacity: ${updated.capacity}, status: ${updated.status})`,
    });

    return NextResponse.json({ event: updated });
  } catch (error) {
    console.error("PATCH /api/staff/events/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update event." },
      { status: 500 }
    );
  }
}
