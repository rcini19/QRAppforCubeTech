import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getStaffSession } from "@/lib/auth";
import { formatManilaDateTime } from "@/lib/time";

function csvCell(value: string | null | undefined): string {
  const str = String(value ?? "");
  // Prevent CSV formula injection in Excel if value starts with =, +, -, @
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const staff = await getStaffSession();
  if (!staff) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        registrations: {
          orderBy: { registeredAt: "asc" },
          include: {
            checkedInBy: { select: { name: true } },
          },
        },
      },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found." }, { status: 404 });
    }

    const headers = [
      "Full Name",
      "Email",
      "Mobile",
      "Ticket Code",
      "Status",
      "Registered At (Cebu Time)",
      "Checked In At (Cebu Time)",
      "Checked In By",
    ];

    const lines = [headers.map(csvCell).join(",")];

    for (const r of event.registrations) {
      // Prefix mobile with tab or format as Excel text so leading '0' is preserved cleanly
      const mobileExcel = `="${r.mobile}"`;
      lines.push(
        [
          csvCell(r.fullName),
          csvCell(r.email),
          mobileExcel,
          csvCell(r.ticketCode),
          csvCell(r.status),
          csvCell(formatManilaDateTime(r.registeredAt)),
          csvCell(r.checkedInAt ? formatManilaDateTime(r.checkedInAt) : ""),
          csvCell(r.checkedInBy?.name ?? ""),
        ].join(",")
      );
    }

    // UTF-8 BOM so Excel opens UTF-8 characters properly
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const slug = event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug || "attendees"}-attendees.csv"`,
      },
    });
  } catch (error) {
    console.error("GET /api/staff/events/[id]/export error:", error);
    return NextResponse.json(
      { error: "Failed to export CSV." },
      { status: 500 }
    );
  }
}
