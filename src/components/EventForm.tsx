"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle, Save } from "lucide-react";

export interface EventFormValues {
  id?: string;
  title: string;
  description: string;
  venue: string;
  date: string;
  startTime: string;
  endTime: string;
  capacity: number;
  status: "draft" | "published" | "closed";
  registeredCount?: number;
}

export function EventForm({
  initialValues,
  mode,
}: {
  initialValues: EventFormValues;
  mode: "create" | "edit";
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initialValues.title);
  const [description, setDescription] = useState(initialValues.description);
  const [venue, setVenue] = useState(initialValues.venue);
  const [date, setDate] = useState(initialValues.date);
  const [startTime, setStartTime] = useState(initialValues.startTime);
  const [endTime, setEndTime] = useState(initialValues.endTime);
  const [capacity, setCapacity] = useState(String(initialValues.capacity));
  const [status, setStatus] = useState<"draft" | "published" | "closed">(
    initialValues.status
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});
    setSaving(true);

    try {
      const url =
        mode === "create"
          ? "/api/staff/events"
          : `/api/staff/events/${initialValues.id}`;
      const method = mode === "create" ? "POST" : "PATCH";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          venue,
          date,
          startTime,
          endTime,
          capacity: Number(capacity),
          status,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(data.error ?? "Failed to save event.");
        return;
      }

      router.push("/staff");
      router.refresh();
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm space-y-5"
    >
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          {mode === "create" ? "Create New Event" : "Edit Event"}
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          All times are interpreted in Cebu local time (Asia/Manila, UTC+8).
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{formError}</span>
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="title" className="block text-sm font-medium text-slate-700">
          Event Title *
        </label>
        <input
          id="title"
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Cebu Dev Meetup 2026"
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        {fieldErrors.title && (
          <p className="text-xs text-red-600">{fieldErrors.title}</p>
        )}
      </div>

      <div className="space-y-1">
        <label
          htmlFor="description"
          className="block text-sm font-medium text-slate-700"
        >
          Description *
        </label>
        <textarea
          id="description"
          rows={3}
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe what attendees can expect..."
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        {fieldErrors.description && (
          <p className="text-xs text-red-600">{fieldErrors.description}</p>
        )}
      </div>

      <div className="space-y-1">
        <label htmlFor="venue" className="block text-sm font-medium text-slate-700">
          Venue *
        </label>
        <input
          id="venue"
          type="text"
          required
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          placeholder="Ayala Center Cebu, Function Room 2"
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        {fieldErrors.venue && (
          <p className="text-xs text-red-600">{fieldErrors.venue}</p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1">
          <label htmlFor="date" className="block text-sm font-medium text-slate-700">
            Date (Cebu) *
          </label>
          <input
            id="date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          {fieldErrors.date && (
            <p className="text-xs text-red-600">{fieldErrors.date}</p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="startTime"
            className="block text-sm font-medium text-slate-700"
          >
            Start Time *
          </label>
          <input
            id="startTime"
            type="time"
            required
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          {fieldErrors.startTime && (
            <p className="text-xs text-red-600">{fieldErrors.startTime}</p>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="endTime"
            className="block text-sm font-medium text-slate-700"
          >
            End Time *
          </label>
          <input
            id="endTime"
            type="time"
            required
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          {fieldErrors.endTime && (
            <p className="text-xs text-red-600">{fieldErrors.endTime}</p>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <label
            htmlFor="capacity"
            className="block text-sm font-medium text-slate-700"
          >
            Capacity *
          </label>
          <input
            id="capacity"
            type="number"
            min={1}
            required
            value={capacity}
            onChange={(e) => setCapacity(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
          {initialValues.registeredCount !== undefined && (
            <p className="text-xs text-slate-500">
              Currently registered: {initialValues.registeredCount} (cannot lower below this)
            </p>
          )}
          {fieldErrors.capacity && (
            <p className="text-xs text-red-600">{fieldErrors.capacity}</p>
          )}
        </div>

        <div className="space-y-1">
          <label htmlFor="status" className="block text-sm font-medium text-slate-700">
            Status *
          </label>
          <select
            id="status"
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as "draft" | "published" | "closed")
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="draft">Draft (hidden from attendees)</option>
            <option value="published">Published (visible & open)</option>
            <option value="closed">Closed (stops registrations)</option>
          </select>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
        <button
          type="button"
          onClick={() => router.push("/staff")}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {mode === "create" ? "Create Event" : "Save Changes"}
        </button>
      </div>
    </form>
  );
}
