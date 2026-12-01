import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, ScanLine } from "lucide-react";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatManilaDate, formatManilaTime } from "@/lib/time";
import { StaffNav } from "@/components/StaffNav";
import { AttendeeListClient } from "@/components/AttendeeListClient";

export const dynamic = "force-dynamic";

export default async function StaffEventAttendeesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }

  const { id } = await params;

  const event = await prisma.event.findUnique({
    where: { id },
    include: {
      registrations: {
        orderBy: { registeredAt: "asc" },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const rows = event.registrations.map((r) => ({
    id: r.id,
    fullName: r.fullName,
    email: r.email,
    mobile: r.mobile,
    ticketCode: r.ticketCode,
    status: r.status,
    registeredAt: r.registeredAt.toISOString(),
    checkedInAt: r.checkedInAt?.toISOString() ?? null,
  }));

  return (
    <div>
      <StaffNav staff={staff} />

      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/staff"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Staff Portal
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">{event.title}</h1>
          <p className="text-xs text-slate-600">
            {formatManilaDate(event.startsAt)} ·{" "}
            {formatManilaTime(event.startsAt)} –{" "}
            {formatManilaTime(event.endsAt)} · {event.venue}
          </p>
        </div>

        <Link
          href={`/staff/checkin?eventId=${event.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <ScanLine className="h-4 w-4" />
          Check-in for Event
        </Link>
      </div>

      <AttendeeListClient
        eventId={event.id}
        capacity={event.capacity}
        initialRegistrations={rows}
      />
    </div>
  );
}
