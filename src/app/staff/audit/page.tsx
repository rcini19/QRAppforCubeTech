import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatManilaDateTime } from "@/lib/time";
import { StaffNav } from "@/components/StaffNav";

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  event_created: {
    label: "Event Created",
    color: "bg-indigo-50 border-indigo-200 text-indigo-700",
  },
  event_edited: {
    label: "Event Edited",
    color: "bg-blue-50 border-blue-200 text-blue-700",
  },
  event_closed: {
    label: "Event Closed",
    color: "bg-slate-100 border-slate-200 text-slate-700",
  },
  registration_cancelled: {
    label: "Cancelled",
    color: "bg-red-50 border-red-200 text-red-700",
  },
  waitlist_promoted: {
    label: "Waitlist Promoted",
    color: "bg-purple-50 border-purple-200 text-purple-700",
  },
  check_in: {
    label: "Check-in",
    color: "bg-emerald-50 border-emerald-200 text-emerald-700",
  },
  undo_check_in: {
    label: "Undo Check-in",
    color: "bg-amber-50 border-amber-200 text-amber-700",
  },
  staff_created: {
    label: "Staff Added",
    color: "bg-teal-50 border-teal-200 text-teal-700",
  },
  staff_deleted: {
    label: "Staff Removed",
    color: "bg-rose-50 border-rose-200 text-rose-700",
  },
};

export default async function AuditLogPage() {
  const staff = await getStaffSession();
  if (!staff) {
    redirect("/staff/login");
  }
  if (staff.role !== "organizer") {
    redirect("/staff");
  }

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      staffUser: { select: { name: true, username: true, role: true } },
    },
  });

  return (
    <div>
      <StaffNav staff={staff} />

      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950">
          Audit Log
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Chronological record of organizer, door staff, and attendee actions
          (Cebu time).
        </p>
      </div>

      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-sm">
            <thead className="bg-slate-50/90 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">When (Cebu)</th>
                <th className="px-4 py-3.5">Actor</th>
                <th className="px-4 py-3.5">Action</th>
                <th className="px-5 py-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const meta = ACTION_LABELS[log.action] ?? {
                    label: log.action,
                    color: "bg-slate-100 border-slate-200 text-slate-700",
                  };
                  return (
                    <tr key={log.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatManilaDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-900 whitespace-nowrap">
                        {log.staffUser
                          ? `${log.staffUser.name} (${log.staffUser.username})`
                          : "Attendee (Self-service)"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-700">
                        {log.details ?? log.targetId}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
