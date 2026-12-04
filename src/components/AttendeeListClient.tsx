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

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "checked_in", label: "Checked in" },
  { key: "waitlisted", label: "Waitlisted" },
  { key: "cancelled", label: "Cancelled" },
] as const;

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
  const [statusFilter, setStatusFilter] = useState<string>("all");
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
    return registrations.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.ticketCode.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
      );
    });
  }, [registrations, query, statusFilter]);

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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="card-surface p-4">
          <div className="text-xs font-medium text-slate-500">
            Registered / Capacity
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-950 tabular-nums">
            {activeCount} / {capacity}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs font-medium text-slate-500">
            Checked in / Registered
          </div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {checkedInCount} / {activeCount}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs font-medium text-slate-500">Spots Left</div>
          <div className="mt-1 text-2xl font-extrabold text-indigo-700 tabular-nums">
            {spotsLeft}
          </div>
        </div>
        <div className="card-surface p-4">
          <div className="text-xs font-medium text-slate-500">Waitlisted</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700 tabular-nums">
            {waitlistedCount}
          </div>
        </div>
      </div>

      {banner && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            banner.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Filter Tabs + Search + CSV */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => {
            const count =
              tab.key === "all"
                ? registrations.length
                : registrations.filter((r) => r.status === tab.key).length;
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by attendee name, email, or ticket code..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm shadow-soft outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            />
          </div>
          <a
            href={`/api/staff/events/${eventId}/export`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-soft transition hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-sm">
            <thead className="bg-slate-50/90 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Attendee</th>
                <th className="px-4 py-3.5">Contact</th>
                <th className="px-4 py-3.5">Ticket Code</th>
                <th className="px-4 py-3.5">Registered At</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-slate-500"
                  >
                    No matching registrations found.
                  </td>
                </tr>
              ) : (
                filtered.map((reg) => {
                  const isBusy = busyId === reg.id;
                  const initials = reg.fullName
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();

                  return (
                    <tr key={reg.id} className="transition hover:bg-slate-50/80">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700 border border-indigo-100">
                            {initials}
                          </div>
                          <span className="font-semibold text-slate-900">
                            {reg.fullName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        <div className="font-medium text-slate-700">
                          {reg.email}
                        </div>
                        <div className="text-slate-400">{reg.mobile}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
                          {reg.ticketCode}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                        {formatManilaDateTime(reg.registeredAt)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {reg.status === "checked_in" && (
                          <div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Checked in
                            </span>
                            {reg.checkedInAt && (
                              <div className="mt-0.5 text-[11px] text-slate-400">
                                {formatManilaDateTime(reg.checkedInAt)}
                              </div>
                            )}
                          </div>
                        )}
                        {reg.status === "confirmed" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                            <Clock className="h-3.5 w-3.5" />
                            Confirmed
                          </span>
                        )}
                        {reg.status === "waitlisted" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Waitlisted
                            {reg.id === firstWaitlistedId ? " (#1)" : ""}
                          </span>
                        )}
                        {reg.status === "cancelled" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                            <XCircle className="h-3.5 w-3.5" />
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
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
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400"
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
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                          >
                            <Undo2 className="h-3.5 w-3.5" />
                            Undo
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
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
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
