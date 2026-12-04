import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StaffNav } from "@/components/StaffNav";
import { CheckInClient } from "@/components/CheckInClient";

export const dynamic = "force-dynamic";

export default async function StaffCheckInPage({
  searchParams,
}: {
  searchParams: Promise<{ eventId?: string }>;
}) {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }

  const { eventId } = await searchParams;

  const events = await prisma.event.findMany({
    orderBy: { startsAt: "asc" },
    include: {
      registrations: {
        select: { status: true },
      },
    },
  });

  const options = events.map((ev) => ({
    id: ev.id,
    title: ev.title,
    startsAt: ev.startsAt.toISOString(),
    endsAt: ev.endsAt.toISOString(),
    registeredCount: ev.registrations.filter(
      (r) => r.status === "confirmed" || r.status === "checked_in"
    ).length,
    checkedInCount: ev.registrations.filter((r) => r.status === "checked_in")
      .length,
  }));

  const now = new Date();
  const defaultEventId =
    eventId ??
    events.find((ev) => ev.title.includes("Cebu Dev Meetup"))?.id ??
    events.find((ev) => ev.endsAt >= now)?.id ??
    events[0]?.id;

  return (
    <div>
      <StaffNav staff={staff} />
      <CheckInClient events={options} initialEventId={defaultEventId} />
    </div>
  );
}
