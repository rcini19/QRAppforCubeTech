"use client";

import { useState, useMemo } from "react";
import {
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  ArrowUpCircle,
  Undo2,
  Download,
  Loader2,
} from "lucide-react";
import { formatManilaDateTime } from "@/lib/time";

export interface AttendeeRow {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  ticketCode: string;
  status: string;
  registeredAt: string;
  checkedInAt: string | null;
}

export function AttendeeListClient({
  eventId,
  capacity,
  initialRegistrations,
}: {
  eventId: string;
  capacity: number;
  initialRegistrations: AttendeeRow[];
}) {
  const [registrations, setRegistrations] =
    useState<AttendeeRow[]>(initialRegistrations);
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const activeCount = registrations.filter(
    (r) => r.status === "confirmed" || r.status === "checked_in"
  ).length;
  const checkedInCount = registrations.filter(
    (r) => r.status === "checked_in"
  ).length;
  const waitlistedCount = registrations.filter(
    (r) => r.status === "waitlisted"
  ).length;
  const spotsLeft = Math.max(0, capacity - activeCount);

  const firstWaitlistedId = useMemo(
    () => registrations.find((r) => r.status === "waitlisted")?.id ?? null,
    [registrations]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.ticketCode.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
    );
  }, [registrations, query]);

  async function runAction(
    id: string,
    endpoint: string,
    nextStatus: string,
    successText: string
  ) {
    setBusyId(id);
    setBanner(null);
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "error", text: data.error ?? "Action failed." });
        return;
      }
      setRegistrations((prev) =>
        prev.map((row) =>
          row.id === id
            ? {
                ...row,
                status: nextStatus,
                checkedInAt:
                  nextStatus === "confirmed" ? null : row.checkedInAt,
              }
            : row
        )
      );
      setBanner({ type: "success", text: successText });
    } catch {
      setBanner({ type: "error", text: "Network error. Please try again." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            Registered / Capacity
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900">
            {activeCount} / {capacity}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">
            Checked in / Registered
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {checkedInCount} / {activeCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Spots Left</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">
            {spotsLeft}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="text-xs font-medium text-slate-500">Waitlisted</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">
            {waitlistedCount}
          </div>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Search + CSV Export */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by attendee name or ticket code..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
        <a
          href={`/api/staff/events/${eventId}/export`}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </a>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Ticket Code</th>
                <th className="px-4 py-3">Registered At</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500"
                  >
                    No matching registrations found.
                  </td>
                </tr>
              ) : (
                filtered.map((reg) => {
                  const isBusy = busyId === reg.id;
                  return (
                    <tr key={reg.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {reg.fullName}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{reg.email}</div>
                        <div className="text-slate-500">{reg.mobile}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800">
                        {reg.ticketCode}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatManilaDateTime(reg.registeredAt)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {reg.status === "checked_in" && (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Checked in
                            </span>
                            {reg.checkedInAt && (
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {formatManilaDateTime(reg.checkedInAt)}
                              </div>
                            )}
                          </div>
                        )}
                        {reg.status === "confirmed" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800">
                            <Clock className="h-3.5 w-3.5" />
                            Confirmed
                          </span>
                        )}
                        {reg.status === "waitlisted" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Waitlisted
                            {reg.id === firstWaitlistedId ? " (#1)" : ""}
                          </span>
                        )}
                        {reg.status === "cancelled" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        {reg.status === "waitlisted" && (
                          <button
                            type="button"
                            disabled={isBusy || spotsLeft === 0}
                            title={
                              spotsLeft === 0
                                ? "No spots available — cancel a registration or increase capacity first"
                                : "Promote to confirmed ticket"
                            }
                            onClick={() =>
                              runAction(
                                reg.id,
                                `/api/staff/registrations/${reg.id}/promote`,
                                "confirmed",
                                `Promoted ${reg.fullName} to Confirmed.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <ArrowUpCircle className="h-3.5 w-3.5" />
                            )}
                            Promote
                          </button>
                        )}

                        {reg.status === "checked_in" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Undo check-in for ${reg.fullName}? This action will be recorded.`
                                )
                              ) {
                                runAction(
                                  reg.id,
                                  `/api/staff/registrations/${reg.id}/undo-checkin`,
                                  "confirmed",
                                  `Undid check-in for ${reg.fullName}. Ticket is back to Confirmed.`
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            Undo Check-in
                          </button>
                        )}

                        {(reg.status === "confirmed" ||
                          reg.status === "waitlisted") && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Cancel registration for ${reg.fullName}?`
                                )
                              ) {
                                runAction(
                                  reg.id,
                                  `/api/staff/registrations/${reg.id}/cancel`,
                                  "cancelled",
                                  `Cancelled registration for ${reg.fullName}.`
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}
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
