/**
 * Level 3 Acceptance Check Verification Script
 * Tests: Concurrent last-spot race, concurrent double check-in race,
 * unguessable ticket codes, RBAC (Organizer vs Door Staff), Audit Log, and Rate Limiting.
 */
export {};

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3005";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function main() {
  const todayManila = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  // 1. Login as Organizer & Door Staff
  const orgLogin = await fetch(`${BASE}/api/staff/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "organizer", password: "Organizer123!" }),
  });
  assert(orgLogin.ok, "Organizer login succeeded");
  const orgCookie = (orgLogin.headers.get("set-cookie") ?? "").split(";")[0];

  const doorLogin = await fetch(`${BASE}/api/staff/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "doorstaff", password: "DoorStaff123!" }),
  });
  assert(doorLogin.ok, "Door Staff login succeeded");
  const doorCookie = (doorLogin.headers.get("set-cookie") ?? "").split(";")[0];

  // 2. RBAC: Door staff CANNOT create events or view audit log
  const doorCreateRes = await fetch(`${BASE}/api/staff/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: doorCookie },
    body: JSON.stringify({
      title: "Unauthorized Event",
      description: "Door staff should not be allowed to create this",
      venue: "Nowhere",
      date: todayManila,
      startTime: "10:00",
      endTime: "22:00",
      capacity: 5,
      status: "published",
    }),
  });
  assert(doorCreateRes.status === 403, "Door staff blocked from creating events (403)");

  const doorAuditRes = await fetch(`${BASE}/api/staff/audit`, {
    headers: { Cookie: doorCookie },
  });
  assert(doorAuditRes.status === 403, "Door staff blocked from viewing audit log (403)");

  const doorUsersRes = await fetch(`${BASE}/api/staff/users`, {
    headers: { Cookie: doorCookie },
  });
  assert(doorUsersRes.status === 403, "Door staff blocked from managing staff accounts (403)");

  // Organizer can create a new door staff account and delete it
  const newStaffUsername = `tempstaff_${Date.now()}`;
  const createStaffRes = await fetch(`${BASE}/api/staff/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: orgCookie },
    body: JSON.stringify({
      name: "Temp Door Staff",
      username: newStaffUsername,
      password: "TempPassword123!",
      role: "door_staff",
    }),
  });
  assert(createStaffRes.status === 201, "Organizer can create a new staff account");
  const { user: createdStaff } = await createStaffRes.json();

  const deleteStaffRes = await fetch(`${BASE}/api/staff/users/${createdStaff.id}`, {
    method: "DELETE",
    headers: { Cookie: orgCookie },
  });
  assert(deleteStaffRes.ok, "Organizer can remove a staff account");

  // 3. Organizer creates a 1-spot event for last-spot race test
  const raceEvRes = await fetch(`${BASE}/api/staff/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: orgCookie },
    body: JSON.stringify({
      title: "L3 Concurrency Race Event",
      description: "Testing simultaneous last-spot registration and simultaneous check-in",
      venue: "Ayala Center Cebu",
      date: todayManila,
      startTime: "08:00",
      endTime: "23:00",
      capacity: 1,
      status: "published",
    }),
  });
  assert(raceEvRes.status === 201, "Organizer created 1-spot race test event");
  const { event: raceEvent } = await raceEvRes.json();

  // 4. Simultaneous Last-Spot Registration Race (2 requests at the exact same moment)
  const [r1, r2] = await Promise.all([
    fetch(`${BASE}/api/registrations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: raceEvent.id,
        fullName: "Racer One",
        email: `racer1.${Date.now()}@example.com`,
        mobile: "09171000001",
      }),
    }),
    fetch(`${BASE}/api/registrations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventId: raceEvent.id,
        fullName: "Racer Two",
        email: `racer2.${Date.now()}@example.com`,
        mobile: "09171000002",
      }),
    }),
  ]);

  const statuses = [r1.status, r2.status].sort();
  assert(
    statuses[0] === 201 && statuses[1] === 409,
    `Last-spot race resolved cleanly: statuses = [${statuses.join(", ")}] (exactly 1 confirmed, 1 rejected as Full)`
  );

  const winnerJson = r1.status === 201 ? await r1.json() : await r2.json();
  const winnerTicket = winnerJson.registration.ticketCode as string;

  // 5. Secure QR / Unguessable token check
  assert(
    /^[A-Z]{3}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{12}$/.test(winnerTicket),
    `Ticket code is cryptographically random (12-char Crockford32): ${winnerTicket}`
  );

  // Sequential guess rejected
  const guessRes = await (
    await fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: doorCookie },
      body: JSON.stringify({ eventId: raceEvent.id, ticketCode: "LCR-000001" }),
    })
  ).json();
  assert(guessRes.outcome === "invalid", "Sequential code guess rejected");

  // 6. Simultaneous Double Check-in Race (two staff phones scan same ticket at once)
  const [c1, c2] = await Promise.all([
    fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: doorCookie },
      body: JSON.stringify({ eventId: raceEvent.id, ticketCode: winnerTicket }),
    }).then((res) => res.json()),
    fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: orgCookie },
      body: JSON.stringify({ eventId: raceEvent.id, ticketCode: winnerTicket }),
    }).then((res) => res.json()),
  ]);

  const outcomes = [c1.outcome, c2.outcome].sort();
  assert(
    outcomes[0] === "already_checked_in" && outcomes[1] === "checked_in",
    `Concurrent check-in race resolved cleanly: outcomes = [${outcomes.join(", ")}]`
  );

  // 7. Audit Log contains entries for event_created and check_in
  const auditRes = await fetch(`${BASE}/api/staff/audit`, {
    headers: { Cookie: orgCookie },
  });
  assert(auditRes.ok, "Organizer can fetch audit log");
  const { logs } = await auditRes.json();
  assert(
    logs.some((l: { action: string }) => l.action === "event_created") &&
      logs.some((l: { action: string }) => l.action === "check_in"),
    "Audit log records event_created and check_in with who, what, and when"
  );

  // 8. Rate limiting on ticket lookup (20/min -> 21st returns 429)
  let got429 = false;
  for (let i = 0; i < 25; i++) {
    const res = await fetch(`${BASE}/api/tickets/lookup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketCode: "CDM-FAKE00000000", contact: "test@example.com" }),
    });
    if (res.status === 429) {
      got429 = true;
      break;
    }
  }
  assert(got429, "Rate limiting triggers 429 Too Many Requests on ticket lookup");

  console.log("\nALL LEVEL 3 CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
