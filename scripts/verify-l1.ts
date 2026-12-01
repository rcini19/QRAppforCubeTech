/**
 * Level 1 Acceptance Check Verification Script
 * Runs against a running local server (default http://localhost:3000)
 */
const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";

function assert(cond: boolean, msg: string) {
  if (!cond) {
    throw new Error(`FAIL: ${msg}`);
  }
  console.log(`PASS: ${msg}`);
}

async function main() {
  // 1. Fetch public events
  const evRes = await fetch(`${BASE}/api/events`);
  assert(evRes.ok, "GET /api/events returns 200");
  const { events } = await evRes.json();
  const cebuMeetup = events.find((e: { title: string }) =>
    e.title.includes("Cebu Dev Meetup 2026")
  );
  const fullEvent = events.find((e: { isFull: boolean }) => e.isFull);
  assert(Boolean(cebuMeetup), "Seeded Cebu Dev Meetup 2026 exists");
  assert(Boolean(fullEvent), "Seeded Full event exists");

  // 2. Bad email & 10-digit mobile -> both show field errors
  const badRegRes = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: cebuMeetup.id,
      fullName: "Test User",
      email: "not-an-email",
      mobile: "0917123456", // 10 digits
    }),
  });
  assert(badRegRes.status === 400, "Invalid email & 10-digit mobile returns 400");
  const badRegData = await badRegRes.json();
  assert(
    Boolean(badRegData.fieldErrors?.email && badRegData.fieldErrors?.mobile),
    "Both email and mobile field errors are returned"
  );

  // 3. Register for Cebu Dev Meetup 2026
  const testEmail = `l1.tester.${Date.now()}@example.com`;
  const regRes = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: cebuMeetup.id,
      fullName: "L1 Acceptance Tester",
      email: testEmail,
      mobile: "09179998888",
    }),
  });
  assert(regRes.status === 201, "Valid registration succeeds with 201");
  const { registration } = await regRes.json();
  assert(Boolean(registration.ticketCode), `Generated ticket code: ${registration.ticketCode}`);

  // 4. Duplicate email blocked
  const dupRes = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: cebuMeetup.id,
      fullName: "L1 Acceptance Tester",
      email: testEmail,
      mobile: "09179998888",
    }),
  });
  assert(dupRes.status === 409, "Duplicate email for same event is blocked (409)");

  // 5. Registering on full event blocked on server
  const fullRegRes = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: fullEvent.id,
      fullName: "Late Attendee",
      email: `late.${Date.now()}@example.com`,
      mobile: "09179997777",
    }),
  });
  assert(fullRegRes.status === 409, "Server blocks registration when event is full");

  // 6. Ticket lookup with correct code + email
  const lookupOk = await fetch(`${BASE}/api/tickets/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ticketCode: registration.ticketCode,
      contact: testEmail,
    }),
  });
  assert(lookupOk.status === 200, "Ticket lookup succeeds with ticket code + email");

  // 7. Ticket lookup with wrong email reveals nothing
  const lookupBad = await fetch(`${BASE}/api/tickets/lookup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ticketCode: registration.ticketCode,
      contact: "wrong@example.com",
    }),
  });
  assert(lookupBad.status === 404, "Wrong email returns 404 Ticket not found");
  const lookupBadData = await lookupBad.json();
  assert(!lookupBadData.ticket, "No ticket details leaked on failed lookup");

  // 8. Unauthenticated staff page redirects to /staff/login & API returns 401
  const unauthPage = await fetch(`${BASE}/staff`, { redirect: "manual" });
  assert(
    unauthPage.status === 307 || unauthPage.status === 302,
    "Signed-out access to /staff redirects to sign-in"
  );
  const unauthApi = await fetch(`${BASE}/api/staff/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ eventId: cebuMeetup.id, ticketCode: registration.ticketCode }),
  });
  assert(unauthApi.status === 401, "Signed-out access to /api/staff/checkin returns 401");

  // 9. Staff sign-in
  const loginRes = await fetch(`${BASE}/api/staff/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "organizer", password: "Organizer123!" }),
  });
  assert(loginRes.status === 200, "Staff sign-in succeeds");
  const setCookie = loginRes.headers.get("set-cookie") ?? "";
  const cookieHeader = setCookie.split(";")[0];
  assert(cookieHeader.startsWith("staff_session="), "Session cookie issued");

  // 10. Check in valid ticket -> Checked in (green)
  const ci1 = await fetch(`${BASE}/api/staff/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ eventId: cebuMeetup.id, ticketCode: registration.ticketCode }),
  });
  const ci1Data = await ci1.json();
  assert(
    ci1Data.outcome === "checked_in" && ci1Data.attendeeName === "L1 Acceptance Tester",
    "Valid ticket checks in with attendee name"
  );

  // 11. Check in same ticket again -> Already checked in (yellow) with time
  const ci2 = await fetch(`${BASE}/api/staff/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ eventId: cebuMeetup.id, ticketCode: registration.ticketCode }),
  });
  const ci2Data = await ci2.json();
  assert(
    ci2Data.outcome === "already_checked_in" && Boolean(ci2Data.checkedInAt),
    "Second scan returns Already checked in with first check-in time"
  );

  // 12. Made-up code & code from another event -> Invalid ticket
  const ciFake = await fetch(`${BASE}/api/staff/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ eventId: cebuMeetup.id, ticketCode: "CDM-000001" }),
  });
  const ciFakeData = await ciFake.json();
  assert(ciFakeData.outcome === "invalid", "Made-up code returns Invalid ticket");

  const ciWrongEvent = await fetch(`${BASE}/api/staff/checkin`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookieHeader },
    body: JSON.stringify({ eventId: fullEvent.id, ticketCode: registration.ticketCode }),
  });
  const ciWrongData = await ciWrongEvent.json();
  assert(ciWrongData.outcome === "invalid", "Ticket from another event returns Invalid ticket");

  // 13. Attendee list totals
  const listRes = await fetch(`${BASE}/api/staff/events/${cebuMeetup.id}/attendees`, {
    headers: { Cookie: cookieHeader },
  });
  const listData = await listRes.json();
  assert(
    listData.totals.registered >= 4 && listData.totals.checkedIn >= 2,
    `Attendee list totals accurate (${listData.totals.registered}/${listData.totals.capacity} registered, ${listData.totals.checkedIn} checked in)`
  );

  console.log("\nALL LEVEL 1 CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
