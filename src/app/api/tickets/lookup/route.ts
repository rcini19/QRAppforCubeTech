import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ticketLookupSchema } from "@/lib/validation";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({
    key: `ticket_lookup:${ip}`,
    limit: 20,
    windowMs: 60_000,
  });

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many lookup attempts. Please wait a moment and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(rl.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await req.json();
    const parsed = ticketLookupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Ticket not found" },
        { status: 404 }
      );
    }

    const { ticketCode, contact } = parsed.data;
    const normalizedContact = contact.trim().toLowerCase();

    const registration = await prisma.registration.findUnique({
      where: { ticketCode },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            venue: true,
            startsAt: true,
            endsAt: true,
            status: true,
          },
        },
      },
    });

    if (
      !registration ||
      (registration.email.toLowerCase() !== normalizedContact &&
        registration.mobile.trim() !== contact.trim())
    ) {
      return NextResponse.json(
        { error: "Ticket not found" },
        { status: 404 }
      );
    }

    let waitlistPosition: number | null = null;
    if (registration.status === "waitlisted") {
      waitlistPosition = await prisma.registration.count({
        where: {
          eventId: registration.eventId,
          status: "waitlisted",
          registeredAt: { lte: registration.registeredAt },
        },
      });
    }

    return NextResponse.json({
      ticket: {
        id: registration.id,
        fullName: registration.fullName,
        email: registration.email,
        mobile: registration.mobile,
        ticketCode: registration.ticketCode,
        status: registration.status,
        waitlistPosition,
        registeredAt: registration.registeredAt.toISOString(),
        checkedInAt: registration.checkedInAt?.toISOString() ?? null,
        event: {
          id: registration.event.id,
          title: registration.event.title,
          venue: registration.event.venue,
          startsAt: registration.event.startsAt.toISOString(),
          endsAt: registration.event.endsAt.toISOString(),
          status: registration.event.status,
        },
      },
    });
  } catch (error) {
    console.error("POST /api/tickets/lookup error:", error);
    return NextResponse.json(
      { error: "Unable to look up ticket" },
      { status: 500 }
    );
  }
}
