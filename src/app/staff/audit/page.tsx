import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatManilaDateTime } from "@/lib/time";
import { StaffNav } from "@/components/StaffNav";

export const dynamic = "force-dynamic";

const ACTION_LABELS: Record<string, { label: string; color: string }> = {
  event_created: { label: "Event Created", color: "bg-blue-100 text-blue-800" },
  event_edited: { label: "Event Edited", color: "bg-indigo-100 text-indigo-800" },
  event_closed: { label: "Event Closed", color: "bg-slate-200 text-slate-800" },
  registration_cancelled: {
    label: "Cancelled",
    color: "bg-red-100 text-red-800",
  },
  waitlist_promoted: {
    label: "Waitlist Promoted",
    color: "bg-purple-100 text-purple-800",
  },
  check_in: { label: "Check-in", color: "bg-emerald-100 text-emerald-800" },
  undo_check_in: {
    label: "Undo Check-in",
    color: "bg-amber-100 text-amber-800",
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

      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Audit Log
        </h1>
        <p className="text-sm text-slate-600">
          Recent staff and attendee actions (who, what, and when in Cebu time).
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">When (Cebu)</th>
                <th className="px-4 py-3">Who</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No audit entries recorded yet.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const meta = ACTION_LABELS[log.action] ?? {
                    label: log.action,
                    color: "bg-slate-100 text-slate-700",
                  };
                  return (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatManilaDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-900 whitespace-nowrap">
                        {log.staffUser
                          ? `${log.staffUser.name} (${log.staffUser.username})`
                          : "Attendee (Self-service)"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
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
