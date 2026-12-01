import { notFound, redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getManilaDateKey, getManilaTime24 } from "@/lib/time";
import { StaffNav } from "@/components/StaffNav";
import { EventForm } from "@/components/EventForm";

export const dynamic = "force-dynamic";

export default async function EditEventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }
  if (staff.role !== "organizer") {
    redirect("/staff");
  }

  const { id } = await params;
  const event = await prisma.event.findUnique({
    where: { id },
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

  return (
    <div>
      <StaffNav staff={staff} />
      <EventForm
        mode="edit"
        initialValues={{
          id: event.id,
          title: event.title,
          description: event.description,
          venue: event.venue,
          date: getManilaDateKey(event.startsAt),
          startTime: getManilaTime24(event.startsAt),
          endTime: getManilaTime24(event.endsAt),
          capacity: event.capacity,
          status: event.status as "draft" | "published" | "closed",
          registeredCount: event._count.registrations,
        }}
      />
    </div>
  );
}
