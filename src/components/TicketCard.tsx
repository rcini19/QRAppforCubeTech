"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Calendar,
  Clock,
  MapPin,
  User,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Copy,
  Check,
} from "lucide-react";
import {
  formatManilaDate,
  formatManilaTime,
  formatManilaDateTime,
} from "@/lib/time";

export interface TicketData {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  ticketCode: string;
  status: string;
  registeredAt: string;
  checkedInAt?: string | null;
  waitlistPosition?: number | null;
  event: {
    id: string;
    title: string;
    venue: string;
    startsAt: string;
    endsAt: string;
  };
}

export function TicketCard({ ticket }: { ticket: TicketData }) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const isConfirmed = ticket.status === "confirmed";
  const isCheckedIn = ticket.status === "checked_in";
  const isWaitlisted = ticket.status === "waitlisted";
  const isCancelled = ticket.status === "cancelled";

  useEffect(() => {
    if (isWaitlisted || isCancelled) {
      setQrDataUrl("");
      return;
    }

    let active = true;
    QRCode.toDataURL(ticket.ticketCode, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch((err) => {
        console.error("QR generation failed:", err);
      });

    return () => {
      active = false;
    };
  }, [ticket.ticketCode, isWaitlisted, isCancelled]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(ticket.ticketCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  }

  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-elevated">
      {/* Pass Header */}
      <div
        className={`relative px-6 py-5 text-white ${
          isCancelled
            ? "bg-gradient-to-br from-red-600 to-rose-700"
            : isWaitlisted
              ? "bg-gradient-to-br from-amber-500 to-orange-600"
              : isCheckedIn
                ? "bg-gradient-to-br from-emerald-600 to-teal-700"
                : "bg-gradient-to-br from-indigo-600 via-blue-600 to-blue-700"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-widest text-white/80">
            {isWaitlisted ? "Waitlist Pass" : "Digital Entry Pass"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold backdrop-blur">
            {isConfirmed && (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
              </>
            )}
            {isCheckedIn && (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Checked In
              </>
            )}
            {isWaitlisted && (
              <>
                <AlertCircle className="h-3.5 w-3.5" /> Waitlisted
              </>
            )}
            {isCancelled && (
              <>
                <XCircle className="h-3.5 w-3.5" /> Cancelled
              </>
            )}
          </span>
        </div>
        <h2 className="mt-2 text-xl font-extrabold leading-snug tracking-tight">
          {ticket.event.title}
        </h2>
      </div>

      {/* QR Code Area */}
      <div className="relative flex flex-col items-center justify-center bg-slate-50/70 px-6 py-7">
        {isWaitlisted ? (
          <div className="w-full rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center">
            <p className="text-base font-bold text-amber-950">
              {ticket.waitlistPosition
                ? `You are #${ticket.waitlistPosition} on the waitlist`
                : "You are on the waitlist"}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-amber-800">
              Waitlisted entries do not have an active check-in QR code yet. If
              a spot opens and staff promote you, your QR pass will appear here
              automatically.
            </p>
          </div>
        ) : isCancelled ? (
          <div className="w-full rounded-2xl border border-red-200 bg-red-50 p-5 text-center">
            <p className="text-base font-bold text-red-950">
              Registration Cancelled
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-red-700">
              This pass has been cancelled and is no longer valid for check-in.
            </p>
          </div>
        ) : (
          <>
            <div className="relative rounded-2xl border border-slate-200 bg-white p-3.5 shadow-soft">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ticket ${ticket.ticketCode}`}
                  className="h-52 w-52 sm:h-56 sm:w-56 rounded-lg"
                />
              ) : (
                <div className="flex h-52 w-52 sm:h-56 sm:w-56 items-center justify-center text-xs text-slate-400">
                  Generating QR code...
                </div>
              )}
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500">
              Present this QR code to door staff at the entrance
            </p>
          </>
        )}

        {/* Ticket Code Pill + Copy */}
        <div className="mt-4 flex items-center gap-2 rounded-xl bg-slate-950 pl-4 pr-2 py-1.5 text-white shadow-sm">
          <span className="font-mono text-sm sm:text-base font-bold tracking-wider select-all">
            {ticket.ticketCode}
          </span>
          <button
            type="button"
            onClick={copyCode}
            title="Copy ticket code"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-slate-200 transition hover:bg-white/20"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Perforated Boarding-Pass Divider */}
      <div className="relative flex items-center bg-white">
        <div className="h-6 w-3 rounded-r-full bg-[#f8fafc] border-y border-r border-slate-200/80 -ml-px" />
        <div className="flex-1 border-t-2 border-dashed border-slate-200 mx-2" />
        <div className="h-6 w-3 rounded-l-full bg-[#f8fafc] border-y border-l border-slate-200/80 -mr-px" />
      </div>

      {/* Attendee & Event Details */}
      <div className="space-y-3.5 px-6 pb-6 pt-3 text-sm">
        <div className="flex items-start gap-3">
          <User className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Attendee
            </div>
            <div className="font-bold text-slate-950">{ticket.fullName}</div>
            <div className="text-xs text-slate-500">
              {ticket.email} · {ticket.mobile}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="flex items-start gap-2.5">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Date
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-900">
                {formatManilaDate(ticket.event.startsAt)}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Time (PHT)
              </div>
              <div className="text-xs sm:text-sm font-semibold text-slate-900">
                {formatManilaTime(ticket.event.startsAt)} –{" "}
                {formatManilaTime(ticket.event.endsAt)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Venue
            </div>
            <div className="font-semibold text-slate-900">
              {ticket.event.venue}
            </div>
          </div>
        </div>

        {isCheckedIn && ticket.checkedInAt && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
            Checked in on {formatManilaDateTime(ticket.checkedInAt)}
          </div>
        )}
      </div>
    </div>
  );
}
