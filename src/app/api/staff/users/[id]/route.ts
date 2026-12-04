import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (staff.role !== "organizer") {
    return NextResponse.json(
      { error: "Forbidden: Only organizers can delete staff accounts." },
      { status: 403 }
    );
  }

  try {
    const { id } = await context.params;
    if (id === staff.id) {
      return NextResponse.json(
        { error: "You cannot delete your own signed-in account." },
        { status: 400 }
      );
    }

    const target = await prisma.staffUser.findUnique({
      where: { id },
      select: { id: true, name: true, username: true, role: true },
    });
    if (!target) {
      return NextResponse.json(
        { error: "Staff account not found." },
        { status: 404 }
      );
    }

    await prisma.staffUser.delete({ where: { id } });

    await recordAuditLog({
      staffUserId: staff.id,
      action: "staff_deleted",
      targetId: target.id,
      details: `Removed staff account "${target.username}" (${target.name})`,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/staff/users/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete staff account." },
      { status: 500 }
    );
  }
}
