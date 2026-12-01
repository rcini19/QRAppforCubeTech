import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Users,
  ScanLine,
  Calendar,
  MapPin,
  Plus,
  Pencil,
  Download,
} from "lucide-react";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatManilaDate, formatManilaTime, isEventStarted } from "@/lib/time";
import { StaffNav } from "@/components/StaffNav";

export const dynamic = "force-dynamic";

export default async function StaffDashboardPage() {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }

  const events = await prisma.event.findMany({
    orderBy: { startsAt: "asc" },
    include: {
      registrations: {
        select: { status: true },
      },
    },
  });

  const now = new Date();
  const isOrganizer = staff.role === "organizer";

  return (
    <div>
      <StaffNav staff={staff} />

      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Staff Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Live capacity, check-ins, waitlists, and no-shows across all events.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isOrganizer && (
            <Link
              href="/staff/events/new"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-600 bg-white px-3.5 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
            >
              <Plus className="h-4 w-4" />
              New Event
            </Link>
          )}
          <Link
            href="/staff/checkin"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
          >
            <ScanLine className="h-4 w-4" />
            Open Check-in
          </Link>
        </div>
      </div>

      <div className="grid gap-4">
        {events.map((event) => {
          const confirmedOnly = event.registrations.filter(
            (r) => r.status === "confirmed"
          ).length;
          const checkedIn = event.registrations.filter(
            (r) => r.status === "checked_in"
          ).length;
          const waitlisted = event.registrations.filter(
            (r) => r.status === "waitlisted"
          ).length;
          const cancelled = event.registrations.filter(
            (r) => r.status === "cancelled"
          ).length;
          const totalConfirmed = confirmedOnly + checkedIn;
          const started = isEventStarted(event.startsAt, now);
          const noShows = started ? confirmedOnly : null;

          return (
            <div
              key={event.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {event.title}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        event.status === "published"
                          ? "bg-emerald-100 text-emerald-800"
                          : event.status === "draft"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {event.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatManilaDate(event.startsAt)} ·{" "}
                      {formatManilaTime(event.startsAt)} –{" "}
                      {formatManilaTime(event.endsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {event.venue}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isOrganizer && (
                    <Link
                      href={`/staff/events/${event.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                  )}
                  <a
                    href={`/api/staff/events/${event.id}/export`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </a>
                  <Link
                    href={`/staff/events/${event.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Attendees
                  </Link>
                  <Link
                    href={`/staff/checkin?eventId=${event.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <ScanLine className="h-3.5 w-3.5" />
                    Check-in
                  </Link>
                </div>
              </div>

              {/* Dashboard Metrics Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-2 border-t border-slate-100 text-center">
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <div className="text-[11px] font-medium text-slate-500">
                    Capacity
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {event.capacity}
                  </div>
                </div>
                <div className="rounded-lg bg-blue-50 p-2.5">
                  <div className="text-[11px] font-medium text-blue-700">
                    Confirmed
                  </div>
                  <div className="text-lg font-bold text-blue-900">
                    {totalConfirmed}
                  </div>
                </div>
                <div className="rounded-lg bg-emerald-50 p-2.5">
                  <div className="text-[11px] font-medium text-emerald-700">
                    Checked in
                  </div>
                  <div className="text-lg font-bold text-emerald-900">
                    {checkedIn}
                  </div>
                </div>
                <div className="rounded-lg bg-amber-50 p-2.5">
                  <div className="text-[11px] font-medium text-amber-700">
                    Waitlisted
                  </div>
                  <div className="text-lg font-bold text-amber-900">
                    {waitlisted}
                  </div>
                </div>
                <div className="rounded-lg bg-red-50 p-2.5">
                  <div className="text-[11px] font-medium text-red-700">
                    Cancelled
                  </div>
                  <div className="text-lg font-bold text-red-900">
                    {cancelled}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 p-2.5">
                  <div className="text-[11px] font-medium text-slate-500">
                    No-shows
                  </div>
                  <div className="text-lg font-bold text-slate-800">
                    {noShows !== null ? noShows : "—"}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
