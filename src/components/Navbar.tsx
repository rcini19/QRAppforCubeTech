import Link from "next/link";
import { QrCode, Ticket, ShieldCheck, Calendar } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 font-bold text-slate-900 tracking-tight"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
            <QrCode className="h-4 w-4" />
          </span>
          <span className="text-sm sm:text-base">Cebu Events</span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2 text-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
          >
            <Calendar className="h-4 w-4" />
            <span>Events</span>
          </Link>
          <Link
            href="/ticket"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
          >
            <Ticket className="h-4 w-4" />
            <span>Find Ticket</span>
          </Link>
          <Link
            href="/staff"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-medium text-blue-700 bg-blue-50 hover:bg-blue-100"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Staff</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
