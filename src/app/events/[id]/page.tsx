import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  Ticket,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatManilaDate, formatManilaTime, isEventEnded } from "@/lib/time";
import { RegistrationForm } from "@/components/RegistrationForm";

export const dynamic = "force-dynamic";

export default async function EventDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const event = await prisma.event.findFirst({
    where: { id, status: "published" },
    include: {
      _count: {
        select: {
          registrations: {
            where: { status: { in: ["confirmed", "checked_in"] } },
          },
        },
      },
    },
  });

  if (!event) {
    notFound();
  }

  const registered = event._count.registrations;
  const spotsLeft = Math.max(0, event.capacity - registered);
  const isFull = spotsLeft === 0;
  const ended = isEventEnded(event.endsAt);
  const fillPct = Math.min(
    100,
    Math.round((registered / Math.max(1, event.capacity)) * 100)
  );

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Events
      </Link>

      <div className="grid gap-7 lg:grid-cols-12 items-start">
        {/* Left: Event Overview */}
        <div className="lg:col-span-7 space-y-6">
          <div className="card-surface overflow-hidden">
            <div className="h-2 w-full bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500" />
            <div className="p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                {ended ? (
                  <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                    Ended
                  </span>
                ) : isFull ? (
                  <span className="inline-flex items-center rounded-full bg-red-50 border border-red-200 px-3 py-1 text-xs font-semibold text-red-700">
                    Full · Waitlist Open
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                    Open for Registration
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
                  <Ticket className="h-3 w-3" />
                  Free QR Pass
                </span>
              </div>

              <div className="space-y-3">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
                  {event.title}
                </h1>
                <p className="text-sm sm:text-base leading-relaxed text-slate-600">
                  {event.description}
                </p>
              </div>

              {/* Info Grid */}
              <div className="grid gap-3.5 sm:grid-cols-2 pt-4 border-t border-slate-100">
                <div className="flex items-start gap-3 rounded-xl bg-slate-50/80 p-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm border border-slate-100">
                    <Calendar className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Date
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {formatManilaDate(event.startsAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50/80 p-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm border border-slate-100">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Time (Cebu / UTC+8)
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {formatManilaTime(event.startsAt)} –{" "}
                      {formatManilaTime(event.endsAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50/80 p-3.5 sm:col-span-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm border border-slate-100">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Venue
                    </div>
                    <div className="text-sm font-semibold text-slate-900 mt-0.5">
                      {event.venue}
                    </div>
                  </div>
                </div>
              </div>

              {/* Capacity Meter */}
              <div className="rounded-xl border border-slate-200/80 bg-white p-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                    <Users className="h-4 w-4 text-indigo-600" />
                    Seat Availability
                  </span>
                  <span
                    className={`font-bold ${
                      isFull ? "text-red-700" : "text-slate-900"
                    }`}
                  >
                    {isFull
                      ? `Full (0 / ${event.capacity} left)`
                      : `${spotsLeft} of ${event.capacity} spots left`}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      isFull
                        ? "bg-red-500"
                        : fillPct >= 75
                          ? "bg-amber-500"
                          : "bg-indigo-600"
                    }`}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sticky Registration Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <RegistrationForm
            eventId={event.id}
            isFull={isFull}
            isEnded={ended}
          />
        </div>
      </div>
    </div>
  );
}
