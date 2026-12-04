import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { withTxRetry } from "@/lib/tx-retry";
import { sendTicketEmail } from "@/lib/email";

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

    const result = await withTxRetry(() =>
      prisma.$transaction(async (tx) => {
        const reg = await tx.registration.findUnique({
          where: { id },
          include: { event: true },
        });

        if (!reg) {
          return {
            status: 404 as const,
            body: { error: "Registration not found." },
          };
        }

        if (reg.status !== "waitlisted") {
          return {
            status: 400 as const,
            body: { error: "Only waitlisted registrations can be promoted." },
          };
        }

        // Lock event row to avoid overbooking during promotion
        await tx.event.update({
          where: { id: reg.eventId },
          data: { updatedAt: new Date() },
        });

        const activeCount = await tx.registration.count({
          where: {
            eventId: reg.eventId,
            status: { in: ["confirmed", "checked_in"] },
          },
        });

        if (activeCount >= reg.event.capacity) {
          return {
            status: 409 as const,
            body: {
              error:
                "Event is still at full capacity. Cancel a registration or raise capacity first.",
            },
          };
        }

        const promoted = await tx.registration.update({
          where: { id },
          data: {
            status: "confirmed",
            promotedAt: new Date(),
          },
        });

        return {
          status: 200 as const,
          body: {
            registration: promoted,
            event: reg.event,
          },
        };
      },
      { maxWait: 10000, timeout: 15000 })
    );

    if (result.status === 200 && "registration" in result.body) {
      const { registration, event } = result.body;
      await recordAuditLog({
        staffUserId: staff.id,
        action: "waitlist_promoted",
        targetId: registration.id,
        details: `Promoted ${registration.fullName} (${registration.ticketCode}) from waitlist for "${event.title}"`,
      });

      const emailResult = await sendTicketEmail({
        to: registration.email,
        fullName: registration.fullName,
        ticketCode: registration.ticketCode,
        eventTitle: event.title,
        venue: event.venue,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        kind: "waitlist_promotion",
      });

      return NextResponse.json({
        registration,
        emailSent: emailResult.sent,
        emailPreviewUrl: emailResult.previewUrl ?? null,
      });
    }

    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("POST /api/staff/registrations/[id]/promote error:", error);
    return NextResponse.json(
      { error: "Failed to promote attendee." },
      { status: 500 }
    );
  }
}
