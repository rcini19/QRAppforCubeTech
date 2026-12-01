import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const events = await prisma.event.findMany({
      where: { status: "published" },
      orderBy: { startsAt: "asc" },
      include: {
        _count: {
          select: {
            registrations: {
              where: { status: { in: ["confirmed", "checked_in"] } },
            },
          },
        },
      },
    });

    const formatted = events.map((event) => {
      const activeCount = event._count.registrations;
      const spotsLeft = Math.max(0, event.capacity - activeCount);
      return {
        id: event.id,
        title: event.title,
        description: event.description,
        venue: event.venue,
        startsAt: event.startsAt.toISOString(),
        endsAt: event.endsAt.toISOString(),
        capacity: event.capacity,
        status: event.status,
        registeredCount: activeCount,
        spotsLeft,
        isFull: spotsLeft === 0,
      };
    });

    return NextResponse.json({ events: formatted });
  } catch (error) {
    console.error("GET /api/events error:", error);
    return NextResponse.json(
      { error: "Failed to load events" },
      { status: 500 }
    );
  }
}
