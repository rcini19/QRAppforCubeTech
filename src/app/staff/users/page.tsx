import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { StaffNav } from "@/components/StaffNav";
import { StaffUsersClient } from "@/components/StaffUsersClient";

export const dynamic = "force-dynamic";

export default async function StaffUsersPage() {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }
  if (staff.role !== "organizer") {
    redirect("/staff");
  }

  const users = await prisma.staffUser.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      createdAt: true,
    },
  });

  return (
    <div>
      <StaffNav staff={staff} />

      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
          Staff Management
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage Organizer and Door Staff accounts and permissions.
        </p>
      </div>

      <StaffUsersClient
        currentUserId={staff.id}
        initialUsers={users.map((u) => ({
          ...u,
          createdAt: u.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
