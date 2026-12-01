import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

/**
 * Helper to create a Date for a given Asia/Manila (UTC+8) calendar day offset and hour:minute.
 */
function manilaDate(dayOffset: number, hour24: number, minute = 0): Date {
  // Get current date parts in Asia/Manila
  const now = new Date();
  const manilaParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = Number(manilaParts.find((p) => p.type === "year")!.value);
  const month = Number(manilaParts.find((p) => p.type === "month")!.value);
  const day = Number(manilaParts.find((p) => p.type === "day")!.value);

  // Build UTC midnight of that Manila date, add dayOffset, then apply Manila time (UTC+8 -> subtract 8h)
  const utcMs =
    Date.UTC(year, month - 1, day + dayOffset, hour24 - 8, minute, 0, 0);
  return new Date(utcMs);
}

async function main() {
  console.log("Seeding Cebu Event Check-in database...");

  // Ensure partial unique index exists in SQLite for active registrations
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "registrations_active_event_email_idx"
    ON "registrations"("event_id", lower("email"))
    WHERE "status" IN ('confirmed', 'checked_in', 'waitlisted');
  `);

  // Clear existing data in safe order for idempotent seeding
  await prisma.auditLog.deleteMany();
  await prisma.registration.deleteMany();
  await prisma.event.deleteMany();
  await prisma.staffUser.deleteMany();

  // 1. Seed Staff Users (hashed passwords with bcrypt)
  const organizerHash = await bcrypt.hash("Organizer123!", 12);
  const doorStaffHash = await bcrypt.hash("DoorStaff123!", 12);

  const organizer = await prisma.staffUser.create({
    data: {
      name: "Maria Santos",
      username: "organizer",
      passwordHash: organizerHash,
      role: "organizer",
    },
  });

  const doorStaff = await prisma.staffUser.create({
    data: {
      name: "Juan Dela Cruz",
      username: "doorstaff",
      passwordHash: doorStaffHash,
      role: "door_staff",
    },
  });

  console.log(`Seeded staff accounts: ${organizer.username}, ${doorStaff.username}`);

  // 2. Seed Events (Asia/Manila timezone)
  // Event 1: Cebu Dev Meetup 2026 (Today, capacity 30, open for registration & check-in today)
  const devMeetup = await prisma.event.create({
    data: {
      title: "Cebu Dev Meetup 2026",
      description:
        "Join Cebu's developer community for lightning talks, live demos, and networking covering modern web engineering, AI tooling, and cloud architecture. Free snacks and coffee provided.",
      venue: "Ayala Center Cebu, Function Room 2",
      startsAt: manilaDate(0, 14, 0), // Today 2:00 PM PHT
      endsAt: manilaDate(0, 22, 0), // Today 10:00 PM PHT
      capacity: 30,
      status: "published",
    },
  });

  // Event 2: Seeded FULL event (Today, capacity 3, 3 confirmed registrations)
  const fullWorkshop = await prisma.event.create({
    data: {
      title: "Cebu UI/UX & Frontend Workshop",
      description:
        "Hands-on design systems and accessibility workshop for frontend engineers and product designers in Cebu. Small cohort for interactive code reviews.",
      venue: "Cebu IT Park, Skyrise 4B Room 301",
      startsAt: manilaDate(0, 13, 0), // Today 1:00 PM PHT
      endsAt: manilaDate(0, 21, 0), // Today 9:00 PM PHT
      capacity: 3,
      status: "published",
    },
  });

  // Event 3: Upcoming future event (7 days from today)
  const cloudSummit = await prisma.event.create({
    data: {
      title: "Cebu Cloud & AI Summit 2026",
      description:
        "Full-day technical conference featuring engineering leaders from across the Visayas discussing distributed systems, DevOps, and production AI.",
      venue: "SM Seaside City Cebu, Sky Hall",
      startsAt: manilaDate(7, 9, 0), // +7 days 9:00 AM PHT
      endsAt: manilaDate(7, 17, 0), // +7 days 5:00 PM PHT
      capacity: 50,
      status: "published",
    },
  });

  // Event 4: Past event (Ended 7 days ago)
  const pastEvent = await prisma.event.create({
    data: {
      title: "Cebu Tech Kickoff 2026",
      description:
        "Community kickoff and lightning talks celebrating Cebu's growing tech ecosystem.",
      venue: "The Company Cebu, IT Park",
      startsAt: manilaDate(-7, 18, 0),
      endsAt: manilaDate(-7, 21, 0),
      capacity: 20,
      status: "published",
    },
  });

  // 3. Seed Registrations
  // Cebu Dev Meetup 2026 (3 confirmed, 1 checked in -> 26 of 30 spots left)
  await prisma.registration.createMany({
    data: [
      {
        eventId: devMeetup.id,
        fullName: "Carlo Mendoza",
        email: "carlo.mendoza@example.com",
        mobile: "09171234561",
        ticketCode: "CDM-7K3P9Q2X8M4R",
        status: "confirmed",
      },
      {
        eventId: devMeetup.id,
        fullName: "Ana Reyes",
        email: "ana.reyes@example.com",
        mobile: "09171234562",
        ticketCode: "CDM-4N8V2W6Y9T5J",
        status: "confirmed",
      },
      {
        eventId: devMeetup.id,
        fullName: "Miguel Villanueva",
        email: "miguel.v@example.com",
        mobile: "09171234563",
        ticketCode: "CDM-9H5C3F7B2D8K",
        status: "checked_in",
        checkedInAt: new Date(),
        checkedInById: organizer.id,
      },
    ],
  });

  // Full Workshop (3 of 3 confirmed -> FULL!)
  await prisma.registration.createMany({
    data: [
      {
        eventId: fullWorkshop.id,
        fullName: "Patricia Lim",
        email: "patricia.lim@example.com",
        mobile: "09181234501",
        ticketCode: "CUW-2M9R5T8K4P7X",
        status: "confirmed",
      },
      {
        eventId: fullWorkshop.id,
        fullName: "Rafael Tan",
        email: "rafael.tan@example.com",
        mobile: "09181234502",
        ticketCode: "CUW-6V3N8Q5W2J9C",
        status: "confirmed",
      },
      {
        eventId: fullWorkshop.id,
        fullName: "Sofia Garcia",
        email: "sofia.garcia@example.com",
        mobile: "09181234503",
        ticketCode: "CUW-8B4F7H2D9Y5L",
        status: "confirmed",
      },
    ],
  });

  // Cloud Summit (1 registration)
  await prisma.registration.create({
    data: {
      eventId: cloudSummit.id,
      fullName: "Gabriel Aquino",
      email: "gabriel.aquino@example.com",
      mobile: "09191234501",
      ticketCode: "CAS-5P2K9M4R7X3N",
      status: "confirmed",
    },
  });

  // Past Event (2 registrations)
  await prisma.registration.createMany({
    data: [
      {
        eventId: pastEvent.id,
        fullName: "Elena Bautista",
        email: "elena.b@example.com",
        mobile: "09201234501",
        ticketCode: "CTK-3J7V5W9T2Q8F",
        status: "checked_in",
        checkedInAt: manilaDate(-7, 18, 15),
        checkedInById: organizer.id,
      },
      {
        eventId: pastEvent.id,
        fullName: "Mark Cruz",
        email: "mark.cruz@example.com",
        mobile: "09201234502",
        ticketCode: "CTK-9D4C8H2B6Y5M",
        status: "confirmed",
      },
    ],
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
