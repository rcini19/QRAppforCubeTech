"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { QrCode, Ticket, ShieldCheck, Calendar } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const isEvents = pathname === "/" || pathname.startsWith("/events");
  const isTicket = pathname.startsWith("/ticket");
  const isStaff = pathname.startsWith("/staff");

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/75 bg-white/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="group flex items-center gap-2.5 font-bold text-slate-900 tracking-tight"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-sm transition group-hover:scale-105">
            <QrCode className="h-4.5 w-4.5" />
          </span>
          <div className="leading-tight">
            <div className="text-sm sm:text-base font-bold text-slate-900">
              Cebu Events
            </div>
            <div className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-slate-400">
              QR Pass &amp; Check-in
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-1.5 text-sm">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-medium transition ${
              isEvents
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Calendar className="h-4 w-4" />
            <span>Events</span>
          </Link>
          <Link
            href="/ticket"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-medium transition ${
              isTicket
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <Ticket className="h-4 w-4" />
            <span className="hidden xs:inline sm:inline">Find Ticket</span>
          </Link>
          <Link
            href="/staff"
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-semibold transition ${
              isStaff
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Staff</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
