import Link from "next/link";
import {
  Clock,
  MapPin,
  Users,
  ArrowRight,
  Sparkles,
  Ticket,
  Globe,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  formatManilaDate,
  formatManilaTime,
  getManilaMonthDay,
  isEventEnded,
} from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const events = await prisma.event.findMany({
    where: { status: "published" },
    orderBy: { startsAt: "asc" },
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

  const now = new Date();
  const upcoming = events.filter((e) => !isEventEnded(e.endsAt, now));
  const past = events.filter((e) => isEventEnded(e.endsAt, now));

  return (
    <div className="space-y-10">
      {/* Modern Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-9 sm:px-10 sm:py-12 text-white shadow-elevated">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/30 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-blue-500/20 blur-3xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-indigo-200 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Cebu Community &amp; Tech Events</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
              Discover events. Get your QR pass in seconds.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Free admission with instant digital QR tickets and fast door
              check-in. Reserve your spot or join the waitlist anytime.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/ticket"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-indigo-50"
            >
              <Ticket className="h-4 w-4 text-indigo-600" />
              Find My Ticket
            </Link>
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2.5 text-xs font-medium text-slate-300">
              <Globe className="h-3.5 w-3.5 text-indigo-300" />
              <span>Asia/Manila (UTC+8)</span>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
              Upcoming Events
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {upcoming.length} {upcoming.length === 1 ? "event" : "events"}{" "}
              scheduled
            </p>
          </div>
        </div>

        {upcoming.length === 0 ? (
          <div className="card-surface p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              No upcoming events right now
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Check back soon for new community meetups and workshops.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {upcoming.map((event) => {
              const registered = event._count.registrations;
              const spotsLeft = Math.max(0, event.capacity - registered);
              const isFull = spotsLeft === 0;
              const fillPct = Math.min(
                100,
                Math.round((registered / Math.max(1, event.capacity)) * 100)
              );
              const { month, day } = getManilaMonthDay(event.startsAt);

              return (
                <Link
                  key={event.id}
                  href={`/events/${event.id}`}
                  className="group card-surface flex flex-col justify-between p-6 transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-elevated"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        {/* Calendar Date Badge */}
                        <div className="flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-2xl border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-center">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                            {month}
                          </span>
                          <span className="text-lg font-extrabold leading-tight text-slate-900">
                            {day}
                          </span>
                        </div>
                        <div className="space-y-1">
                          <h3 className="text-lg font-bold tracking-tight text-slate-950 group-hover:text-indigo-700 transition">
                            {event.title}
                          </h3>
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {event.description}
                          </p>
                        </div>
                      </div>

                      {isFull ? (
                        <span className="shrink-0 inline-flex items-center rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          Full
                        </span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Open
                        </span>
                      )}
                    </div>

                    <div className="space-y-2 rounded-xl bg-slate-50/80 p-3.5 text-xs sm:text-sm text-slate-600">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 shrink-0 text-indigo-500" />
                        <span className="font-medium text-slate-700">
                          {formatManilaDate(event.startsAt)} ·{" "}
                          {formatManilaTime(event.startsAt)} –{" "}
                          {formatManilaTime(event.endsAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
                        <span className="line-clamp-1">{event.venue}</span>
                      </div>
                    </div>
                  </div>

                  {/* Capacity Progress + CTA */}
                  <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5 text-slate-600">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          {isFull ? (
                            <span className="text-red-700">
                              0 of {event.capacity} spots left (Waitlist open)
                            </span>
                          ) : (
                            <span>
                              {spotsLeft} of {event.capacity} spots left
                            </span>
                          )}
                        </span>
                        <span className="text-slate-400">{fillPct}% full</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all ${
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

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-xs font-medium text-slate-500">
                        Free admission
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
                        {isFull ? "Join Waitlist" : "View & Register"}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Past Events */}
      {past.length > 0 && (
        <section className="space-y-4 pt-6 border-t border-slate-200/80">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-700">Past Events</h2>
            <span className="text-xs text-slate-400">
              Registration closed
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {past.map((event) => (
              <Link
                key={event.id}
                href={`/events/${event.id}`}
                className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white/60 p-4 transition hover:bg-white hover:border-slate-300"
              >
                <div className="space-y-1 min-w-0">
                  <h3 className="font-semibold text-slate-800 truncate">
                    {event.title}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {formatManilaDate(event.startsAt)} ·{" "}
                    {formatManilaTime(event.startsAt)} –{" "}
                    {formatManilaTime(event.endsAt)} · {event.venue}
                  </p>
                </div>
                <span className="shrink-0 inline-flex items-center rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  Ended
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
