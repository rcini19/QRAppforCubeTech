import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock, MapPin, Users } from "lucide-react";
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

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Events
      </Link>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {ended ? (
                <span className="inline-flex items-center rounded-full bg-slate-200 px-3 py-0.5 text-xs font-semibold text-slate-700">
                  Ended
                </span>
              ) : isFull ? (
                <span className="inline-flex items-center rounded-full bg-red-100 px-3 py-0.5 text-xs font-semibold text-red-800">
                  Full
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-semibold text-emerald-800">
                  Open for Registration
                </span>
              )}
              <span className="inline-flex items-center rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                Free Event
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {event.title}
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-slate-600">
              {event.description}
            </p>

            <div className="grid gap-3 pt-3 border-t border-slate-100 text-sm text-slate-700 sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <div className="text-xs text-slate-500">Date</div>
                  <div className="font-medium">
                    {formatManilaDate(event.startsAt)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <div className="text-xs text-slate-500">Time (Cebu / UTC+8)</div>
                  <div className="font-medium">
                    {formatManilaTime(event.startsAt)} –{" "}
                    {formatManilaTime(event.endsAt)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <div className="text-xs text-slate-500">Venue</div>
                  <div className="font-medium">{event.venue}</div>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <div>
                  <div className="text-xs text-slate-500">Availability</div>
                  <div className="font-medium">
                    {isFull
                      ? `Full (0 of ${event.capacity} spots left)`
                      : `${spotsLeft} of ${event.capacity} spots left`}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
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
