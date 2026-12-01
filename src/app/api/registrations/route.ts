import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrationSchema } from "@/lib/validation";
import { generateTicketCode } from "@/lib/ticket";
import { isEventEnded } from "@/lib/time";
import { withTxRetry } from "@/lib/tx-retry";
import { sendTicketEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registrationSchema.safeParse(body);

    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      return NextResponse.json(
        { error: "Please fix the highlighted fields.", fieldErrors },
        { status: 400 }
      );
    }

    const { eventId, fullName, email, mobile, joinWaitlist } = parsed.data;

    const result = await withTxRetry(() =>
      prisma.$transaction(async (tx) => {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event || event.status !== "published") {
          return {
            status: 404 as const,
            body: { error: "Event not found or not open for registration." },
          };
        }

        if (isEventEnded(event.endsAt)) {
          return {
            status: 400 as const,
            body: { error: "This event has already ended." },
          };
        }

        // Acquire write lock on the event row to serialize concurrent last-spot registrations
        await tx.event.update({
          where: { id: eventId },
          data: { updatedAt: new Date() },
        });

        // Check duplicate active registration (cancelled registrations do not block re-registering)
        const existing = await tx.registration.findFirst({
          where: {
            eventId,
            email,
            status: { in: ["confirmed", "checked_in", "waitlisted"] },
          },
        });

        if (existing) {
          return {
            status: 409 as const,
            body: {
              error:
                "This email address is already registered for this event. Use 'Find Ticket' to view your ticket.",
              fieldErrors: {
                email: "This email is already registered for this event.",
              },
            },
          };
        }

        // Server-side capacity check (confirmed + checked_in count toward capacity)
        const activeCount = await tx.registration.count({
          where: {
            eventId,
            status: { in: ["confirmed", "checked_in"] },
          },
        });

        const isFull = activeCount >= event.capacity;

        if (isFull && !joinWaitlist) {
          return {
            status: 409 as const,
            body: {
              error:
                "Sorry, this event is already full. You can join the waitlist instead.",
              isFull: true,
            },
          };
        }

        const targetStatus = isFull ? "waitlisted" : "confirmed";

        let ticketCode = generateTicketCode(event.title);
        for (let attempt = 0; attempt < 5; attempt++) {
          const collision = await tx.registration.findUnique({
            where: { ticketCode },
            select: { id: true },
          });
          if (!collision) break;
          ticketCode = generateTicketCode(event.title);
        }

        const registration = await tx.registration.create({
          data: {
            eventId,
            fullName,
            email,
            mobile,
            ticketCode,
            status: targetStatus,
          },
          include: {
            event: {
              select: {
                id: true,
                title: true,
                venue: true,
                startsAt: true,
                endsAt: true,
              },
            },
          },
        });

        let waitlistPosition: number | null = null;
        if (targetStatus === "waitlisted") {
          waitlistPosition = await tx.registration.count({
            where: {
              eventId,
              status: "waitlisted",
              registeredAt: { lte: registration.registeredAt },
            },
          });
        }

        return {
          status: 201 as const,
          body: {
            registration: {
              id: registration.id,
              fullName: registration.fullName,
              email: registration.email,
              mobile: registration.mobile,
              ticketCode: registration.ticketCode,
              status: registration.status,
              waitlistPosition,
              registeredAt: registration.registeredAt.toISOString(),
              event: {
                id: registration.event.id,
                title: registration.event.title,
                venue: registration.event.venue,
                startsAt: registration.event.startsAt.toISOString(),
                endsAt: registration.event.endsAt.toISOString(),
              },
            },
          },
        };
      })
    );

    // Send confirmation email for confirmed registrations (Level 3)
    if (
      result.status === 201 &&
      "registration" in result.body &&
      result.body.registration.status === "confirmed"
    ) {
      const reg = result.body.registration;
      const emailResult = await sendTicketEmail({
        to: reg.email,
        fullName: reg.fullName,
        ticketCode: reg.ticketCode,
        eventTitle: reg.event.title,
        venue: reg.event.venue,
        startsAt: reg.event.startsAt,
        endsAt: reg.event.endsAt,
        kind: "registration",
      });
      return NextResponse.json(
        {
          ...result.body,
          emailSent: emailResult.sent,
          emailPreviewUrl: emailResult.previewUrl ?? null,
        },
        { status: 201 }
      );
    }

    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("POST /api/registrations error:", error);
    return NextResponse.json(
      { error: "Unable to complete registration. Please try again." },
      { status: 500 }
    );
  }
}
