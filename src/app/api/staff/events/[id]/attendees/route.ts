import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";

    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        registrations: {
          orderBy: { registeredAt: "asc" },
          include: {
            checkedInBy: { select: { name: true, username: true } },
          },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const activeRegs = event.registrations.filter(
      (r) => r.status === "confirmed" || r.status === "checked_in"
    );
    const checkedInRegs = event.registrations.filter(
      (r) => r.status === "checked_in"
    );

    const filtered = search
      ? event.registrations.filter(
          (r) =>
            r.fullName.toLowerCase().includes(search) ||
            r.ticketCode.toLowerCase().includes(search) ||
            r.email.toLowerCase().includes(search)
        )
      : event.registrations;

    return NextResponse.json({
      event: {
        id: event.id,
        title: event.title,
        venue: event.venue,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt.toISOString(),
        capacity: event.capacity,
        status: event.status,
      },
      totals: {
        capacity: event.capacity,
        registered: activeRegs.length,
        checkedIn: checkedInRegs.length,
        waitlisted: event.registrations.filter((r) => r.status === "waitlisted").length,
        cancelled: event.registrations.filter((r) => r.status === "cancelled").length,
      },
      registrations: filtered.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        email: r.email,
        mobile: r.mobile,
        ticketCode: r.ticketCode,
        status: r.status,
        registeredAt: r.registeredAt.toISOString(),
        checkedInAt: r.checkedInAt?.toISOString() ?? null,
        checkedInBy: r.checkedInBy?.name ?? null,
      })),
    });
  } catch (error) {
    console.error("GET /api/staff/events/[id]/attendees error:", error);
    return NextResponse.json(
      { error: "Failed to load attendees" },
      { status: 500 }
    );
  }
}
