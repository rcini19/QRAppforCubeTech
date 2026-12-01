import Link from "next/link";
import { Calendar, Clock, MapPin, Users, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatManilaDate, formatManilaTime, isEventEnded } from "@/lib/time";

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
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          Upcoming Events in Cebu
        </h1>
        <p className="text-sm sm:text-base text-slate-600">
          Free community events with instant QR tickets. Times shown in Cebu local time (UTC+8).
        </p>
      </section>

      {upcoming.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          No upcoming events right now. Check back soon!
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {upcoming.map((event) => {
            const registered = event._count.registrations;
            const spotsLeft = Math.max(0, event.capacity - registered);
            const isFull = spotsLeft === 0;

            return (
              <Link
                key={event.id}
                href={`/events/${event.id}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-semibold text-slate-900 group-hover:text-blue-700">
                      {event.title}
                    </h2>
                    {isFull ? (
                      <span className="shrink-0 inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                        Full
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                        Open
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 text-sm text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>{formatManilaDate(event.startsAt)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 shrink-0 text-slate-400" />
                      <span>
                        {formatManilaTime(event.startsAt)} –{" "}
                        {formatManilaTime(event.endsAt)} (Cebu time)
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <span className="line-clamp-1">{event.venue}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-1.5 font-medium text-slate-700">
                    <Users className="h-4 w-4 text-slate-400" />
                    {isFull ? (
                      <span className="text-red-700">
                        0 of {event.capacity} spots left (Full)
                      </span>
                    ) : (
                      <span>
                        {spotsLeft} of {event.capacity} spots left
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 font-semibold text-blue-600 group-hover:translate-x-0.5 transition">
                    Details
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {past.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-slate-200">
          <h2 className="text-lg font-semibold text-slate-700">Past Events</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {past.map((event) => (
              <Link
                key={event.id}
                href={`/events/${event.id}`}
                className="rounded-xl border border-slate-200 bg-slate-100/70 p-4 opacity-80 hover:opacity-100 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-800">{event.title}</h3>
                  <span className="shrink-0 inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    Ended
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600">
                  {formatManilaDate(event.startsAt)} ·{" "}
                  {formatManilaTime(event.startsAt)} –{" "}
                  {formatManilaTime(event.endsAt)} · {event.venue}
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
