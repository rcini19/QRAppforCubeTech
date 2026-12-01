import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";

export async function GET() {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (staff.role !== "organizer") {
    return NextResponse.json(
      { error: "Forbidden: Only organizers can view the audit log." },
      { status: 403 }
    );
  }

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      staffUser: { select: { name: true, username: true, role: true } },
    },
  });

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      action: l.action,
      targetId: l.targetId,
      details: l.details,
      createdAt: l.createdAt.toISOString(),
      actor: l.staffUser
        ? `${l.staffUser.name} (${l.staffUser.username})`
        : "Attendee (Self-service)",
    })),
  });
}
