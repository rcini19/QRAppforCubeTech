"use client";

import { useState } from "react";
import { Search, AlertCircle, Loader2, XCircle, CheckCircle2 } from "lucide-react";
import { TicketCard, type TicketData } from "@/components/TicketCard";

export default function TicketLookupPage() {
  const [ticketCode, setTicketCode] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ticket, setTicket] = useState<TicketData | null>(null);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setTicket(null);

    if (!ticketCode.trim() || !contact.trim()) {
      setError("Please enter both your ticket code and email or mobile number.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/tickets/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketCode: ticketCode.trim(),
          contact: contact.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Ticket not found");
        return;
      }
      setTicket(data.ticket);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelTicket() {
    if (!ticket) return;
    const confirmed = window.confirm(
      "Are you sure you want to cancel this registration? Your spot will be released."
    );
    if (!confirmed) return;

    setCancelling(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/tickets/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketCode: ticket.ticketCode,
          contact: contact.trim() || ticket.email,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to cancel registration.");
        return;
      }
      setTicket({ ...ticket, status: "cancelled" });
      setNotice("Your registration has been cancelled and your spot has been freed.");
    } catch {
      setError("Network error while cancelling.");
    } finally {
      setCancelling(false);
    }
  }

  const canCancel =
    ticket && (ticket.status === "confirmed" || ticket.status === "waitlisted");

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Find Your Ticket
        </h1>
        <p className="text-sm text-slate-600">
          Enter your ticket code along with the email address or mobile number
          you used to register.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{notice}</span>
          </div>
        )}

        <div className="space-y-1">
          <label
            htmlFor="ticketCode"
            className="block text-sm font-medium text-slate-700"
          >
            Ticket Code
          </label>
          <input
            id="ticketCode"
            type="text"
            placeholder="e.g. CDM-7K3P9Q2X8M4R"
            value={ticketCode}
            onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="contact"
            className="block text-sm font-medium text-slate-700"
          >
            Email Address or Mobile Number
          </label>
          <input
            id="contact"
            type="text"
            placeholder="juan@example.com or 09171234567"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:bg-slate-300"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Search className="h-4 w-4" />
          )}
          Look Up Ticket
        </button>
      </form>

      {ticket && (
        <div className="space-y-4">
          <TicketCard ticket={ticket} />

          {canCancel && (
            <div className="text-center">
              <button
                type="button"
                onClick={handleCancelTicket}
                disabled={cancelling}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                {cancelling ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                Cancel My Registration
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
