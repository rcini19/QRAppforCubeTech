import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { getManilaDateKey } from "@/lib/time";
import { StaffNav } from "@/components/StaffNav";
import { EventForm } from "@/components/EventForm";

export const dynamic = "force-dynamic";

export default async function NewEventPage() {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }
  if (staff.role !== "organizer") {
    redirect("/staff");
  }

  return (
    <div>
      <StaffNav staff={staff} />
      <EventForm
        mode="create"
        initialValues={{
          title: "",
          description: "",
          venue: "",
          date: getManilaDateKey(new Date()),
          startTime: "14:00",
          endTime: "18:00",
          capacity: 30,
          status: "draft",
        }}
      />
    </div>
  );
}
