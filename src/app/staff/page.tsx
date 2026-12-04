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
  CheckCircle2,
  Clock,
  Layers,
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

  const totals = events.reduce(
    (acc, ev) => {
      for (const r of ev.registrations) {
        if (r.status === "confirmed" || r.status === "checked_in") {
          acc.confirmed += 1;
        }
        if (r.status === "checked_in") acc.checkedIn += 1;
        if (r.status === "waitlisted") acc.waitlisted += 1;
      }
      return acc;
    },
    { confirmed: 0, checkedIn: 0, waitlisted: 0 }
  );

  return (
    <div>
      <StaffNav staff={staff} />

      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
            Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Monitor capacity, live check-ins, waitlists, and no-shows across all
            events.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {isOrganizer && (
            <Link
              href="/staff/events/new"
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-soft transition hover:bg-indigo-50"
            >
              <Plus className="h-4 w-4" />
              New Event
            </Link>
          )}
          <Link
            href="/staff/checkin"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
          >
            <ScanLine className="h-4 w-4" />
            Open Check-in
          </Link>
        </div>
      </div>

      {/* Top KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-7">
        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Events</div>
            <div className="text-2xl font-extrabold text-slate-950">
              {events.length}
            </div>
          </div>
        </div>

        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Confirmed</div>
            <div className="text-2xl font-extrabold text-slate-950">
              {totals.confirmed}
            </div>
          </div>
        </div>

        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Checked In</div>
            <div className="text-2xl font-extrabold text-emerald-700">
              {totals.checkedIn}
            </div>
          </div>
        </div>

        <div className="card-surface p-4 flex items-center gap-3.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Waitlisted</div>
            <div className="text-2xl font-extrabold text-amber-700">
              {totals.waitlisted}
            </div>
          </div>
        </div>
      </div>

      {/* Per-Event Cards */}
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
          const checkInPct =
            totalConfirmed > 0
              ? Math.round((checkedIn / totalConfirmed) * 100)
              : 0;

          return (
            <div
              key={event.id}
              className="card-surface p-5 sm:p-6 space-y-5 transition hover:border-slate-300"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-bold tracking-tight text-slate-950">
                      {event.title}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize border ${
                        event.status === "published"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : event.status === "draft"
                            ? "bg-amber-50 border-amber-200 text-amber-700"
                            : "bg-slate-100 border-slate-200 text-slate-600"
                      }`}
                    >
                      {event.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatManilaDate(event.startsAt)} ·{" "}
                      {formatManilaTime(event.startsAt)} –{" "}
                      {formatManilaTime(event.endsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {event.venue}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isOrganizer && (
                    <Link
                      href={`/staff/events/${event.id}/edit`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Link>
                  )}
                  <a
                    href={`/api/staff/events/${event.id}/export`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </a>
                  <Link
                    href={`/staff/events/${event.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Attendees
                  </Link>
                  <Link
                    href={`/staff/checkin?eventId=${event.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                  >
                    <ScanLine className="h-3.5 w-3.5" />
                    Check-in
                  </Link>
                </div>
              </div>

              {/* Metrics + Check-in Progress */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] font-medium text-slate-500">
                      Capacity
                    </div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {event.capacity}
                    </div>
                  </div>
                  <div className="rounded-xl bg-indigo-50/70 p-2.5">
                    <div className="text-[11px] font-medium text-indigo-700">
                      Confirmed
                    </div>
                    <div className="text-lg font-extrabold text-indigo-950">
                      {totalConfirmed}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50/80 p-2.5">
                    <div className="text-[11px] font-medium text-emerald-700">
                      Checked in
                    </div>
                    <div className="text-lg font-extrabold text-emerald-900">
                      {checkedIn}
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50/80 p-2.5">
                    <div className="text-[11px] font-medium text-amber-700">
                      Waitlisted
                    </div>
                    <div className="text-lg font-extrabold text-amber-900">
                      {waitlisted}
                    </div>
                  </div>
                  <div className="rounded-xl bg-red-50/70 p-2.5">
                    <div className="text-[11px] font-medium text-red-700">
                      Cancelled
                    </div>
                    <div className="text-lg font-extrabold text-red-900">
                      {cancelled}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] font-medium text-slate-500">
                      No-shows
                    </div>
                    <div className="text-lg font-extrabold text-slate-800">
                      {noShows !== null ? noShows : "—"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs text-slate-500">
                  <div className="flex-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${checkInPct}%` }}
                    />
                  </div>
                  <span className="font-semibold text-slate-600 tabular-nums">
                    {checkInPct}% checked in
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
