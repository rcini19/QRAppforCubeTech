"use client";

import { useState } from "react";
import {
  UserPlus,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  ScanLine,
} from "lucide-react";
import { formatManilaDateTime } from "@/lib/time";

export interface StaffUserRow {
  id: string;
  name: string;
  username: string;
  role: string;
  createdAt: string;
}

export function StaffUsersClient({
  currentUserId,
  initialUsers,
}: {
  currentUserId: string;
  initialUsers: StaffUserRow[];
}) {
  const [users, setUsers] = useState<StaffUserRow[]>(initialUsers);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"door_staff" | "organizer">("door_staff");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setNotice("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/staff/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(data.error ?? "Failed to create staff account.");
        return;
      }

      setUsers((prev) => [...prev, data.user]);
      setName("");
      setUsername("");
      setPassword("");
      setRole("door_staff");
      setNotice(`Created staff account "${data.user.username}".`);
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(user: StaffUserRow) {
    if (
      !window.confirm(
        `Remove staff account "${user.username}" (${user.name})? They will immediately lose access.`
      )
    ) {
      return;
    }

    setDeletingId(user.id);
    setFormError("");
    setNotice("");
    try {
      const res = await fetch(`/api/staff/users/${user.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Failed to delete staff account.");
        return;
      }
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setNotice(`Removed staff account "${user.username}".`);
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Add Staff Form */}
      <form
        onSubmit={handleCreate}
        className="lg:col-span-5 card-surface p-6 space-y-4"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-950">Add Staff Account</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create an Organizer or Door Staff login (passwords are bcrypt-hashed).
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{formError}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{notice}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="staffName"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Full Name *
          </label>
          <input
            id="staffName"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Carlo Reyes"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
          {fieldErrors.name && (
            <p className="text-xs text-red-600">{fieldErrors.name}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="staffUsername"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Username *
          </label>
          <input
            id="staffUsername"
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            placeholder="doorstaff2"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
          {fieldErrors.username && (
            <p className="text-xs text-red-600">{fieldErrors.username}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="staffPassword"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Password *
          </label>
          <input
            id="staffPassword"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          />
          {fieldErrors.password && (
            <p className="text-xs text-red-600">{fieldErrors.password}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="staffRole"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Role *
          </label>
          <select
            id="staffRole"
            value={role}
            onChange={(e) =>
              setRole(e.target.value as "door_staff" | "organizer")
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm outline-none transition focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          >
            <option value="door_staff">Door Staff (Check-in only)</option>
            <option value="organizer">Organizer (Full event &amp; staff access)</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserPlus className="h-4 w-4" />
          )}
          Create Staff Account
        </button>
      </form>

      {/* Staff Accounts Table */}
      <div className="lg:col-span-7 card-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-950">
            Staff Directory ({users.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-sm">
            <thead className="bg-slate-50/90 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Staff Member</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Added</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {u.name}
                        {isSelf && (
                          <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            You
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs text-slate-500">
                        @{u.username}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {u.role === "organizer" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Organizer
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          <ScanLine className="h-3.5 w-3.5" />
                          Door Staff
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatManilaDateTime(u.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {!isSelf && (
                        <button
                          type="button"
                          disabled={deletingId === u.id}
                          onClick={() => handleDelete(u)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                          {deletingId === u.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Remove
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
