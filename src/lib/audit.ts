import { prisma } from "./prisma";

export async function recordAuditLog(params: {
  staffUserId?: string | null;
  action:
    | "event_created"
    | "event_edited"
    | "event_closed"
    | "registration_cancelled"
    | "waitlist_promoted"
    | "check_in"
    | "undo_check_in"
    | "staff_created"
    | "staff_deleted";
  targetId: string;
  details?: string;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        staffUserId: params.staffUserId ?? null,
        action: params.action,
        targetId: params.targetId,
        details: params.details ?? null,
      },
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
