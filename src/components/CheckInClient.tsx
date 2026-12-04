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
  const scannerRef = useRef<{
    stop: () => Promise<void>;
    clear: () => void;
  } | null>(null);
  const cooldownRef = useRef(false);
  const selectedEventIdRef = useRef(selectedEventId);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    selectedEventIdRef.current = selectedEventId;
  }, [selectedEventId]);

  const selectedEvent = eventList.find((e) => e.id === selectedEventId);
  const progressPct =
    selectedEvent && selectedEvent.registeredCount > 0
      ? Math.round(
          (selectedEvent.checkedInCount / selectedEvent.registeredCount) * 100
        )
      : 0;

  const submitCode = useCallback(
    async (codeToCheck: string, fromCamera = false) => {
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
    },
    []
  );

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

            resetTimerRef.current = setTimeout(() => {
              cooldownRef.current = false;
              setScanCooldown(false);
            }, 2000);
          },
          () => {}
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
      <div className="card-surface overflow-hidden">
        {/* Top Live Counter Bar */}
        <div className="bg-slate-950 px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">
              Door Check-in Console
            </h1>
            <p className="text-xs text-slate-400">
              Scan a QR pass or enter the ticket code manually
            </p>
          </div>
          {selectedEvent && (
            <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3.5 py-1.5 text-sm font-bold text-emerald-300 tabular-nums">
              <Users className="h-4 w-4 text-emerald-400" />
              <span>
                {selectedEvent.checkedInCount} / {selectedEvent.registeredCount}{" "}
                checked in
              </span>
            </div>
          )}
        </div>

        {/* Live Progress Strip */}
        <div className="h-1.5 w-full bg-slate-200">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-6 space-y-5">
          {/* Event Picker */}
          <div className="space-y-1.5">
            <label
              htmlFor="eventSelect"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Active Event
            </label>
            <select
              id="eventSelect"
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setResult(null);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none transition focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            >
              {eventList.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({formatManilaDate(ev.startsAt)},{" "}
                  {formatManilaTime(ev.startsAt)})
                </option>
              ))}
            </select>
          </div>

          {/* Camera QR Scanner */}
          <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900">
                  Camera QR Scanner
                </div>
                <div className="text-xs text-slate-500">
                  Auto-resets 2s after each scan
                </div>
              </div>
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <CameraOff className="h-3.5 w-3.5" />
                  Stop Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Start Camera
                </button>
              )}
            </div>

            {cameraError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {cameraError}
              </div>
            )}

            {cameraActive && (
              <div className="space-y-2">
                <div
                  id="qr-reader"
                  className="overflow-hidden rounded-xl border-2 border-indigo-500/40 bg-black shadow-inner"
                />
                <p className="text-center text-xs font-medium text-slate-500">
                  {scanCooldown
                    ? "Scanned! Ready for next attendee in a moment..."
                    : "Point camera at an attendee's QR pass"}
                </p>
              </div>
            )}
          </div>

          {/* Manual / USB Scanner Entry */}
          <form onSubmit={handleSubmit} className="space-y-2">
            <label
              htmlFor="ticketCodeInput"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Manual / USB Scanner Entry
            </label>
            <div className="flex gap-2">
              <input
                ref={inputRef}
                id="ticketCodeInput"
                type="text"
                autoFocus
                placeholder="CDM-7K3P9Q2X8M4R"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value.toUpperCase())}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 font-mono text-sm uppercase outline-none transition focus:bg-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
              />
              <button
                type="submit"
                disabled={loading || !ticketCode.trim() || !selectedEventId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-40"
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
      </div>

      {/* High-Visibility Result Banner (icon + text + color) */}
      {result && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-3xl border-2 p-6 shadow-elevated ${
            result.outcome === "checked_in"
              ? "border-emerald-500 bg-emerald-50 text-emerald-950"
              : result.outcome === "already_checked_in"
                ? "border-amber-500 bg-amber-50 text-amber-950"
                : "border-red-500 bg-red-50 text-red-950"
          }`}
        >
          <div className="flex items-start gap-4">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                result.outcome === "checked_in"
                  ? "bg-emerald-500 text-white"
                  : result.outcome === "already_checked_in"
                    ? "bg-amber-500 text-white"
                    : "bg-red-500 text-white"
              }`}
            >
              {result.outcome === "checked_in" && (
                <CheckCircle2 className="h-7 w-7" />
              )}
              {result.outcome === "already_checked_in" && (
                <AlertTriangle className="h-7 w-7" />
              )}
              {(result.outcome === "invalid" ||
                result.outcome === "not_confirmed") && (
                <XCircle className="h-7 w-7" />
              )}
            </div>

            <div className="space-y-1">
              <div className="text-2xl font-extrabold tracking-tight">
                {result.message}
              </div>
              {result.attendeeName && (
                <div className="text-base font-bold">
                  {result.attendeeName}
                  {result.ticketCode && (
                    <span className="ml-2 rounded-md bg-black/10 px-2 py-0.5 font-mono text-xs">
                      {result.ticketCode}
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
