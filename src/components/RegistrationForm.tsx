"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { TicketCard, type TicketData } from "./TicketCard";

interface RegistrationFormProps {
  eventId: string;
  isFull: boolean;
  isEnded: boolean;
}

export function RegistrationForm({
  eventId,
  isFull,
  isEnded,
}: RegistrationFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [emailPreviewUrl, setEmailPreviewUrl] = useState<string | null>(null);
  const [eventBecameFull, setEventBecameFull] = useState(isFull);

  function validateClient(): Record<string, string> {
    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) {
      errors.fullName = "Full name is required (at least 2 characters).";
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (!/^09\d{9}$/.test(mobile.trim())) {
      errors.mobile =
        "Enter an 11-digit Philippine mobile number starting with 09 (e.g. 09171234567).";
    }
    return errors;
  }

  async function handleSubmit(e: React.FormEvent, joinWaitlist = false) {
    e.preventDefault();
    setFormError("");
    const clientErrors = validateClient();
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/registrations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          fullName: fullName.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          joinWaitlist,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        if (data.isFull) setEventBecameFull(true);
        setFormError(data.error ?? "Registration failed. Please try again.");
        return;
      }

      setTicket(data.registration);
      if (data.emailPreviewUrl && data.emailPreviewUrl !== "disabled-in-test") {
        setEmailPreviewUrl(data.emailPreviewUrl);
      }
    } catch {
      setFormError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (ticket) {
    const isWaitlisted = ticket.status === "waitlisted";
    return (
      <div className="space-y-5">
        <div
          className={`flex items-start gap-3 rounded-2xl border p-4 text-sm shadow-soft ${
            isWaitlisted
              ? "border-amber-200 bg-amber-50 text-amber-950"
              : "border-emerald-200 bg-emerald-50 text-emerald-950"
          }`}
        >
          {isWaitlisted ? (
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <div>
            <p className="font-bold">
              {isWaitlisted
                ? `Added to the waitlist (#${ticket.waitlistPosition ?? 1})`
                : "Registration confirmed!"}
            </p>
            <p className="mt-0.5 text-xs sm:text-sm opacity-90">
              Save your code{" "}
              <span className="font-mono font-bold">{ticket.ticketCode}</span>.
              Retrieve or cancel anytime via{" "}
              <Link href="/ticket" className="underline font-semibold">
                Find Ticket
              </Link>
              .
            </p>
            {emailPreviewUrl && (
              <p className="mt-2 text-xs">
                Sandbox email sent:{" "}
                <a
                  href={emailPreviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="underline font-semibold"
                >
                  Open confirmation email preview
                </a>
              </p>
            )}
          </div>
        </div>
        <TicketCard ticket={ticket} />
      </div>
    );
  }

  const formDisabled = isEnded || submitting;

  return (
    <form
      onSubmit={(e) => handleSubmit(e, eventBecameFull)}
      noValidate
      className="card-surface p-6 sm:p-7 space-y-5"
    >
      <div className="space-y-1">
        <h2 className="text-lg font-bold tracking-tight text-slate-950">
          {eventBecameFull && !isEnded
            ? "Event Full — Join Waitlist"
            : "Reserve Your Spot"}
        </h2>
        <p className="text-xs text-slate-500">
          {eventBecameFull && !isEnded
            ? "All seats are taken. Join the waitlist to be promoted if a spot opens."
            : "Free admission. Your QR pass is generated immediately."}
        </p>
      </div>

      {isEnded && (
        <div className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-medium text-slate-700">
          This event has ended. Registration is closed.
        </div>
      )}

      {!isEnded && eventBecameFull && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm font-medium text-amber-950">
          This event is currently <strong>Full</strong>. Direct registration is
          disabled, but you can join the waitlist below.
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{formError}</span>
        </div>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="fullName"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          Full Name <span className="text-red-500">*</span>
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          placeholder="Juan Dela Cruz"
          value={fullName}
          onChange={(e) => {
            setFullName(e.target.value);
            if (fieldErrors.fullName) {
              setFieldErrors((prev) => ({ ...prev, fullName: "" }));
            }
          }}
          disabled={formDisabled}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
            fieldErrors.fullName
              ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-4 focus:ring-red-100"
              : "border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          } disabled:bg-slate-100 disabled:text-slate-400`}
        />
        {fieldErrors.fullName && (
          <p className="text-xs font-medium text-red-600">
            {fieldErrors.fullName}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          Email Address <span className="text-red-500">*</span>
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="juan@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) {
              setFieldErrors((prev) => ({ ...prev, email: "" }));
            }
          }}
          disabled={formDisabled}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
            fieldErrors.email
              ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-4 focus:ring-red-100"
              : "border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          } disabled:bg-slate-100 disabled:text-slate-400`}
        />
        {fieldErrors.email && (
          <p className="text-xs font-medium text-red-600">
            {fieldErrors.email}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="mobile"
          className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          Mobile Number (PH) <span className="text-red-500">*</span>
        </label>
        <input
          id="mobile"
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="09171234567"
          maxLength={11}
          value={mobile}
          onChange={(e) => {
            setMobile(e.target.value);
            if (fieldErrors.mobile) {
              setFieldErrors((prev) => ({ ...prev, mobile: "" }));
            }
          }}
          disabled={formDisabled}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
            fieldErrors.mobile
              ? "border-red-400 bg-red-50/40 focus:border-red-500 focus:ring-4 focus:ring-red-100"
              : "border-slate-200 bg-slate-50/50 focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
          } disabled:bg-slate-100 disabled:text-slate-400`}
        />
        {fieldErrors.mobile ? (
          <p className="text-xs font-medium text-red-600">
            {fieldErrors.mobile}
          </p>
        ) : (
          <p className="text-[11px] text-slate-400">
            11 digits starting with 09 (e.g. 09171234567)
          </p>
        )}
      </div>

      {eventBecameFull && !isEnded ? (
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            disabled
            className="w-full rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-400 cursor-not-allowed"
          >
            Register (Event Full)
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Join Waitlist
          </button>
        </div>
      ) : (
        <button
          type="submit"
          disabled={formDisabled}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-500"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isEnded ? "Event Ended" : "Complete Registration"}
        </button>
      )}
    </form>
  );
}
