"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ScanLine,
  Users,
  Camera,
  CameraOff,
} from "lucide-react";
import { formatManilaDate, formatManilaTime } from "@/lib/time";

export interface CheckInEventOption {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
  registeredCount: number;
  checkedInCount: number;
}

interface CheckInResult {
  outcome: "checked_in" | "already_checked_in" | "not_confirmed" | "invalid";
  message: string;
  attendeeName?: string;
  ticketCode?: string;
  detail?: string;
  checkedInCount?: number;
  registeredCount?: number;
}

export function CheckInClient({
  events,
  initialEventId,
}: {
  events: CheckInEventOption[];
  initialEventId?: string;
}) {
  const [eventList, setEventList] = useState(events);
  const [selectedEventId, setSelectedEventId] = useState(
    initialEventId && events.some((e) => e.id === initialEventId)
      ? initialEventId
      : events[0]?.id ?? ""
  );
  const [ticketCode, setTicketCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [scanCooldown, setScanCooldown] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const cooldownRef = useRef(false);
  const selectedEventIdRef = useRef(selectedEventId);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    selectedEventIdRef.current = selectedEventId;
  }, [selectedEventId]);

  const selectedEvent = eventList.find((e) => e.id === selectedEventId);

  const submitCode = useCallback(async (codeToCheck: string, fromCamera = false) => {
    const trimmed = codeToCheck.trim();
    const activeEventId = selectedEventIdRef.current;
    if (!trimmed || !activeEventId) return;

    setLoading(true);
    try {
      const res = await fetch("/api/staff/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: activeEventId,
          ticketCode: trimmed,
        }),
      });
      const data = (await res.json()) as CheckInResult;
      setResult(data);

      if (
        typeof data.checkedInCount === "number" &&
        typeof data.registeredCount === "number"
      ) {
        setEventList((prev) =>
          prev.map((ev) =>
            ev.id === activeEventId
              ? {
                  ...ev,
                  checkedInCount: data.checkedInCount!,
                  registeredCount: data.registeredCount!,
                }
              : ev
          )
        );
      }

      setTicketCode("");
      if (!fromCamera) {
        inputRef.current?.focus();
      }
    } catch {
      setResult({
        outcome: "invalid",
        message: "Network Error",
        detail: "Could not reach the server. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  const stopCamera = useCallback(async () => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    cooldownRef.current = false;
    setScanCooldown(false);
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors if already stopped
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  async function startCamera() {
    setCameraError("");
    setCameraActive(true);
  }

  useEffect(() => {
    if (!cameraActive) return;

    let cancelled = false;
    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;

        const scanner = new Html5Qrcode("qr-reader");
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 240, height: 240 } },
          async (decodedText) => {
            if (cooldownRef.current) return;
            cooldownRef.current = true;
            setScanCooldown(true);

            await submitCode(decodedText, true);

            // Show result for ~2 seconds, then automatically get ready for the next scan
            resetTimerRef.current = setTimeout(() => {
              cooldownRef.current = false;
              setScanCooldown(false);
            }, 2000);
          },
          () => {
            // Per-frame decode miss is expected while aiming camera
          }
        );
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error
              ? err.message
              : "Could not access camera. Ensure HTTPS and camera permissions are enabled.";
          setCameraError(
            `Camera unavailable: ${msg}. You can still enter or scan ticket codes manually below.`
          );
          setCameraActive(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .then(() => scannerRef.current?.clear())
          .catch(() => {});
        scannerRef.current = null;
      }
    };
  }, [cameraActive, submitCode]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitCode(ticketCode, false);
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Door Check-in</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Scan a QR ticket with your camera or enter the code manually.
            </p>
          </div>
          {selectedEvent && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-sm font-bold text-emerald-800">
              <Users className="h-4 w-4 text-emerald-600" />
              <span>
                {selectedEvent.checkedInCount} / {selectedEvent.registeredCount}{" "}
                checked in
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <label
            htmlFor="eventSelect"
            className="block text-sm font-medium text-slate-700"
          >
            Event
          </label>
          <select
            id="eventSelect"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setResult(null);
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            {eventList.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({formatManilaDate(ev.startsAt)},{" "}
                {formatManilaTime(ev.startsAt)})
              </option>
            ))}
          </select>
        </div>

        {/* Camera QR Scanner Toggle (Level 3) */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-700">
              Camera QR Scanner
            </span>
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <CameraOff className="h-3.5 w-3.5" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Camera className="h-3.5 w-3.5" />
                Start Camera Scanner
              </button>
            )}
          </div>

          {cameraError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {cameraError}
            </div>
          )}

          {cameraActive && (
            <div className="space-y-2">
              <div
                id="qr-reader"
                className="overflow-hidden rounded-xl border border-slate-300 bg-black"
              />
              <p className="text-center text-xs text-slate-500">
                {scanCooldown
                  ? "Scanned! Getting ready for next attendee..."
                  : "Point camera at an attendee's QR ticket"}
              </p>
            </div>
          )}
        </div>

        {/* Manual Code Entry (always available fallback) */}
        <form onSubmit={handleSubmit} className="space-y-2 pt-2 border-t border-slate-100">
          <label
            htmlFor="ticketCodeInput"
            className="block text-sm font-medium text-slate-700"
          >
            Manual / USB Scanner Entry
          </label>
          <div className="flex gap-2">
            <input
              ref={inputRef}
              id="ticketCodeInput"
              type="text"
              autoFocus
              placeholder="Enter or scan code (e.g. CDM-7K3P9Q2X8M4R)"
              value={ticketCode}
              onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="submit"
              disabled={loading || !ticketCode.trim() || !selectedEventId}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:bg-slate-300"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ScanLine className="h-4 w-4" />
              )}
              Check In
            </button>
          </div>
        </form>
      </div>

      {/* Result Banner — icon + text + color */}
      {result && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border-2 p-6 shadow-sm ${
            result.outcome === "checked_in"
              ? "border-emerald-500 bg-emerald-50 text-emerald-950"
              : result.outcome === "already_checked_in"
                ? "border-amber-500 bg-amber-50 text-amber-950"
                : "border-red-500 bg-red-50 text-red-950"
          }`}
        >
          <div className="flex items-start gap-3.5">
            {result.outcome === "checked_in" && (
              <CheckCircle2 className="h-8 w-8 shrink-0 text-emerald-600" />
            )}
            {result.outcome === "already_checked_in" && (
              <AlertTriangle className="h-8 w-8 shrink-0 text-amber-600" />
            )}
            {(result.outcome === "invalid" ||
              result.outcome === "not_confirmed") && (
              <XCircle className="h-8 w-8 shrink-0 text-red-600" />
            )}

            <div className="space-y-1">
              <div className="text-xl font-bold">{result.message}</div>
              {result.attendeeName && (
                <div className="text-base font-semibold">
                  {result.attendeeName}
                  {result.ticketCode && (
                    <span className="ml-2 font-mono text-xs opacity-75">
                      ({result.ticketCode})
                    </span>
                  )}
                </div>
              )}
              {result.detail && (
                <p className="text-sm opacity-90">{result.detail}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
