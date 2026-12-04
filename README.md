# Cebu Events — Event Registration & QR Check-in

A full-stack web application where organizers create capacity-limited events, attendees register for free QR code tickets, and door staff scan or enter ticket codes to check attendees in — built in **Asia/Manila (UTC+8)** local time.

**Level Reached:** **Level 3 · Advanced** (All Level 1, Level 2, and all 6 Level 3 features implemented; ready for HTTPS deployment via Docker / Render).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19 + TypeScript
- **Styling:** Tailwind CSS (mobile-first, accessible status banners with icon + text + color)
- **Database & ORM:** Prisma 6 + **Supabase PostgreSQL** (transaction pooler for runtime + session pooler for migrations, with SQL migrations and a partial unique index for data integrity)
- **Validation & Security:** Zod (client + server validation), `bcryptjs` (password hashing), HMAC-SHA256 HTTP-only session cookies, sliding-window rate limiting
- **QR & Camera:** `qrcode` (QR generation), `html5-qrcode` (live mobile/desktop camera scanning with 2s auto-reset & manual fallback)
- **Email Sandbox:** `nodemailer` (supports Mailtrap / Resend SMTP via `.env`, or automatic **Ethereal Email** sandbox with instant preview URLs when `SMTP_HOST` is blank)

---

## Quick Start (Local Setup)

### Prerequisites
- Node.js 20+ (tested on Node 22)
- npm 10+

### 1. Install dependencies & configure environment
```bash
npm install
cp .env.example .env
```
*(On Windows PowerShell: `Copy-Item .env.example .env`)*

### 2. Run database migrations & load seed data
```bash
npx prisma migrate dev
npm run db:seed
```

### 3. Start the application
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Demo Staff Logins

Seeded with bcrypt-hashed passwords (`prisma/seed.ts`):

| Role | Username | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Organizer** | `organizer` | `Organizer123!` | Full access: create/edit/close events, manage staff accounts (`/staff/users`), dashboard, CSV export, attendee management, check-in, undo check-in, audit log |
| **Door Staff** | `doorstaff` | `DoorStaff123!` | Check-in screen, attendee list, dashboard view (cannot create/edit events or view audit log) |

### Seeded Demo Events
Running `npm run db:seed` dynamically schedules events in **Asia/Manila (UTC+8)** so check-in works immediately on the day you test:
1. **Cebu Dev Meetup 2026** — Ayala Center Cebu, Function Room 2 · Capacity `30` (Today, 2:00 PM – 10:00 PM PHT, 3 seeded registrations: 2 confirmed, 1 checked in)
2. **Cebu UI/UX & Frontend Workshop** — Cebu IT Park, Skyrise 4B Room 301 · Capacity `3` (Today, 1:00 PM – 9:00 PM PHT, **3/3 confirmed — Full** so you can immediately test `"Full"` and the waitlist)
3. **Cebu Cloud & AI Summit 2026** — SM Seaside City Cebu, Sky Hall · Capacity `50` (+7 days, upcoming)
4. **Cebu Tech Kickoff 2026** — The Company Cebu, IT Park · Capacity `20` (-7 days, marked **Ended**)

---

## Data Model

Defined in `prisma/schema.prisma` and `prisma/migrations/`:

| Table | Key Columns |
| :--- | :--- |
| `events` | `id`, `title`, `description`, `venue`, `starts_at`, `ends_at`, `capacity`, `status` (`draft` \| `published` \| `closed`), `created_at`, `updated_at` |
| `registrations` | `id`, `event_id`, `full_name`, `email`, `mobile`, `ticket_code` (unique), `status` (`confirmed` \| `checked_in` \| `waitlisted` \| `cancelled`), `registered_at`, `checked_in_at`, `checked_in_by`, `cancelled_at`, `promoted_at` |
| `staff_users` | `id`, `name`, `username` (unique), `password_hash`, `role` (`organizer` \| `door_staff`), `created_at` |
| `audit_logs` | `id`, `staff_user_id`, `action`, `target_id`, `details`, `created_at` |

### Partial Unique Index (Duplicate Email Rule)
A PostgreSQL partial unique index enforces one active registration per email per event while allowing cancelled attendees to re-register:
```sql
CREATE UNIQUE INDEX "registrations_active_event_email_idx"
ON "registrations"("event_id", lower("email"))
WHERE "status" IN ('confirmed', 'checked_in', 'waitlisted');
```

---

## Concurrency & Race-Condition Strategy (Level 3)

1. **Last-Spot Registration Race (`POST /api/registrations`):**
   - Wrapped in a database transaction (`prisma.$transaction`) with transient lock retry (`withTxRetry` in `src/lib/tx-retry.ts`).
   - At the start of the transaction, the server executes a write lock on the target event row (`UPDATE events SET updated_at = NOW() WHERE id = ?`), serializing concurrent transactions on that event before counting active (`confirmed` + `checked_in`) registrations and inserting.
   - If two people submit for the final spot at the exact same millisecond, exactly **one** gets `201 Confirmed` and the second receives `409 Full` (or is placed on the waitlist if joining waitlist).

2. **Simultaneous Check-in Race (`POST /api/staff/checkin`):**
   - Uses an atomic conditional update:
     ```ts
     prisma.registration.updateMany({
       where: { id: registration.id, status: "confirmed" },
       data: { status: "checked_in", checkedInAt: now, checkedInById: staff.id },
     })
     ```
   - Only one scanner can observe `updated.count === 1` (`"Checked in"`). Any concurrent scan receives `updated.count === 0` and immediately returns `"Already checked in"` with the first check-in timestamp.

---

## Security & Email Sandbox

- **Unguessable QR / Ticket Codes:** Generated via `crypto.randomBytes(12)` over a 32-character Crockford alphabet (`CDM-XXXXXXXXXXXX`, 60 bits of entropy). Sequential guesses like `CDM-000001` are never valid.
- **Rate Limiting:** Sliding-window rate limiter (`src/lib/rate-limit.ts`) protects `/api/tickets/lookup` (20 req/min), `/api/staff/checkin` (90 req/min), and `/api/staff/login` (20 req/5 min), returning HTTP `429` with `Retry-After`.
- **Email Confirmations:** Sent on confirmed registration and waitlist promotion (`src/lib/email.ts`) with an embedded QR code PNG and ticket lookup link. Leave `SMTP_HOST` blank in `.env` to auto-create an **Ethereal** sandbox inbox (preview links appear in the console and confirmation banner), or configure Mailtrap / Resend SMTP credentials in `.env`.

---

## HTTPS Deployment (Vercel + Supabase, or Render)

Camera QR scanning in mobile browsers requires **HTTPS**.

### Option 1: Vercel + Supabase (Recommended — Free & Fastest)
1. Import this GitHub repo in [Vercel](https://vercel.com/new).
2. Add the environment variables from `.env.example`:
   - `DATABASE_URL` (Supabase Transaction Pooler URL with `?pgbouncer=true`)
   - `DIRECT_URL` (Supabase Session Pooler URL)
   - `SESSION_SECRET` and `QR_SIGNING_SECRET` (long random hex strings)
   - `APP_BASE_URL` (your `https://<project>.vercel.app` URL)
   - Optional: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
3. Deploy — `npm run build` automatically runs `prisma generate && next build`, and Vercel serves the app over HTTPS.

### Option 2: Render (Docker)
This repository also includes a production `Dockerfile` and `render.yaml` blueprint. Connect the repo in Render, set `DATABASE_URL`, `DIRECT_URL`, and `APP_BASE_URL`, and deploy.

---

## Automated Verification Scripts

Run the automated verification scripts against a running server:
```bash
npm run build
npm run start
# In another terminal:
npx tsx scripts/verify-l1.ts
npx tsx scripts/verify-l2.ts
npx tsx scripts/verify-l3.ts
```

---

## Acceptance Checklist

### Level 1 · Core
- [x] **PASS** — Register for Cebu Dev Meetup 2026 on a phone-sized screen and see a ticket with a QR code.
- [x] **PASS** — Scan the QR with any phone QR app: it shows the same ticket code.
- [x] **PASS** — Refresh the browser, then find the ticket again with ticket code + email.
- [x] **PASS** — A wrong ticket code or wrong email shows `"Ticket not found"` and no details.
- [x] **PASS** — Register the same email twice for one event: the second attempt is blocked.
- [x] **PASS** — Submit the form with a bad email and a 10-digit mobile number: both show errors.
- [x] **PASS** — Open the seeded full event: it shows `"Full"` and the Register button is disabled.
- [x] **PASS** — Open a staff page while signed out: redirected to `/staff/login` (and APIs return 401).
- [x] **PASS** — Check in a valid ticket: green `"Checked in"` with the attendee's name.
- [x] **PASS** — Check in the same ticket again: yellow `"Already checked in"` with the first time.
- [x] **PASS** — Enter a made-up code and a real code from a different event: both show `"Invalid ticket"`.
- [x] **PASS** — Attendee list shows correct registered and checked-in totals.

### Level 2 · Intermediate
- [x] **PASS** — Create a Draft event: attendees cannot see it. Publish it: it appears.
- [x] **PASS** — Try to save an event whose end time is before its start time: blocked.
- [x] **PASS** — Try to lower capacity below the number registered: blocked with a message.
- [x] **PASS** — Fill an event, then join the waitlist and see your position (`#1`, etc.).
- [x] **PASS** — Scan a waitlisted ticket: `"On waitlist — not confirmed"`.
- [x] **PASS** — Cancel one confirmed registration: spots left goes up by 1; scanning it shows `"Cancelled"`.
- [x] **PASS** — Promote the first waitlisted person: they now check in successfully.
- [x] **PASS** — Try to cancel a checked-in registration: blocked.
- [x] **PASS** — Undo a check-in: the ticket can be checked in again, and the undo is recorded in `audit_logs`.
- [x] **PASS** — Dashboard counts match the attendee list. CSV export includes UTF-8 BOM and opens cleanly in Excel.

### Level 3 · Advanced
- [x] **PASS** — Camera QR scanning via `html5-qrcode` with ~2s result hold, auto-ready for next scan, and manual fallback.
- [x] **PASS** — Two concurrent registrations for the last spot: only one gets it (`201` + `409`).
- [x] **PASS** — Two concurrent check-ins for the same ticket: only one says `"Checked in"` (`checked_in` + `already_checked_in`).
- [x] **PASS** — Sequential or guessed ticket codes are rejected; codes are 60-bit cryptographically random; lookup & check-in are rate-limited.
- [x] **PASS** — Registration and waitlist-promotion emails send via Nodemailer (Ethereal sandbox or Mailtrap/Resend SMTP) with embedded QR code.
- [x] **PASS** — Door staff cannot create/edit events or view audit log (`403`); Organizer can.
- [ ] **PENDING EXTERNAL HOSTING** — Deployment configuration (`Dockerfile` + `render.yaml`) is ready; deploy to Render/Railway/Vercel to obtain a live HTTPS URL for phone camera testing.

---

## Known Limitations
- In-memory rate limiting resets on serverless cold starts / server restarts (for multi-instance horizontal scaling, swap to Redis/Upstash).
