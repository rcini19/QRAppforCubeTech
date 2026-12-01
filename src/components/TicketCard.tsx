"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Calendar, Clock, MapPin, User, CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { formatManilaDate, formatManilaTime, formatManilaDateTime } from "@/lib/time";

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

interface TicketCardProps {
  ticket: TicketData;
}

export function TicketCard({ ticket }: TicketCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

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

  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md">
      {/* Header Banner */}
      <div
        className={`px-5 py-4 text-white ${
          isCancelled
            ? "bg-red-600"
            : isWaitlisted
              ? "bg-amber-600"
              : isCheckedIn
                ? "bg-emerald-700"
                : "bg-blue-600"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider opacity-90">
            {isWaitlisted ? "Waitlist Entry" : "Event Ticket"}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-semibold">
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
        <h2 className="mt-1.5 text-xl font-bold leading-snug">
          {ticket.event.title}
        </h2>
      </div>

      {/* QR Section */}
      <div className="flex flex-col items-center justify-center border-b border-dashed border-slate-200 bg-slate-50/70 px-5 py-6">
        {isWaitlisted ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center">
            <p className="text-base font-bold text-amber-900">
              {ticket.waitlistPosition
                ? `You are #${ticket.waitlistPosition} on the waitlist`
                : "You are on the waitlist"}
            </p>
            <p className="mt-1 text-xs text-amber-800">
              Waitlisted entries do not have a check-in QR code yet. If a spot
              opens and staff promote you, your confirmed QR ticket will appear
              here.
            </p>
          </div>
        ) : isCancelled ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center">
            <p className="text-base font-bold text-red-900">
              Ticket Cancelled
            </p>
            <p className="mt-1 text-xs text-red-700">
              This registration has been cancelled and can no longer be used for
              check-in.
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ticket ${ticket.ticketCode}`}
                  className="h-56 w-56 sm:h-60 sm:w-60"
                />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center text-xs text-slate-400">
                  Generating QR code...
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-slate-500">
              Show this QR code at the door for check-in
            </p>
          </>
        )}

        <div className="mt-3 rounded-lg bg-slate-900 px-4 py-1.5 font-mono text-base font-bold tracking-wider text-white select-all">
          {ticket.ticketCode}
        </div>
      </div>

      {/* Ticket Details */}
      <div className="space-y-3 px-5 py-5 text-sm">
        <div className="flex items-start gap-3">
          <User className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div>
            <div className="text-xs text-slate-500">Attendee</div>
            <div className="font-semibold text-slate-900">{ticket.fullName}</div>
            <div className="text-xs text-slate-500">
              {ticket.email} · {ticket.mobile}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div>
            <div className="text-xs text-slate-500">Date</div>
            <div className="font-medium text-slate-900">
              {formatManilaDate(ticket.event.startsAt)}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div>
            <div className="text-xs text-slate-500">Time (Cebu / UTC+8)</div>
            <div className="font-medium text-slate-900">
              {formatManilaTime(ticket.event.startsAt)} –{" "}
              {formatManilaTime(ticket.event.endsAt)}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
          <div>
            <div className="text-xs text-slate-500">Venue</div>
            <div className="font-medium text-slate-900">{ticket.event.venue}</div>
          </div>
        </div>

        {isCheckedIn && ticket.checkedInAt && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
            Checked in on {formatManilaDateTime(ticket.checkedInAt)}
          </div>
        )}
      </div>
    </div>
  );
}
