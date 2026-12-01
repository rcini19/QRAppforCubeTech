/**
 * Level 2 Acceptance Check Verification Script
 */
const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3005";

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`PASS: ${msg}`);
}

async function main() {
  // Sign in as organizer
  const loginRes = await fetch(`${BASE}/api/staff/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "organizer", password: "Organizer123!" }),
  });
  assert(loginRes.ok, "Organizer sign-in succeeded");
  const cookie = (loginRes.headers.get("set-cookie") ?? "").split(";")[0];

  // Today's date in Asia/Manila
  const todayManila = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  // 1. End time before start time -> blocked
  const badTimeRes = await fetch(`${BASE}/api/staff/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      title: "Bad Time Event",
      description: "Testing invalid time range validation",
      venue: "Cebu IT Park",
      date: todayManila,
      startTime: "18:00",
      endTime: "14:00",
      capacity: 10,
      status: "draft",
    }),
  });
  assert(badTimeRes.status === 400, "End time before start time is blocked (400)");

  // 2. Create Draft event -> hidden from public attendees
  const draftRes = await fetch(`${BASE}/api/staff/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      title: "L2 Draft Test Event",
      description: "Testing draft visibility, waitlist, cancel, promote, undo, CSV",
      venue: "Cebu Business Park",
      date: todayManila,
      startTime: "10:00",
      endTime: "23:00",
      capacity: 1,
      status: "draft",
    }),
  });
  assert(draftRes.status === 201, "Draft event created");
  const { event: createdEvent } = await draftRes.json();

  const pubBefore = await (await fetch(`${BASE}/api/events`)).json();
  assert(
    !pubBefore.events.some((e: { id: string }) => e.id === createdEvent.id),
    "Draft event is hidden from public attendee list"
  );

  // 3. Publish it -> appears publicly
  const pubPatch = await fetch(`${BASE}/api/staff/events/${createdEvent.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({ statusOnly: true, status: "published" }),
  });
  assert(pubPatch.ok, "Event published");
  const pubAfter = await (await fetch(`${BASE}/api/events`)).json();
  assert(
    pubAfter.events.some((e: { id: string }) => e.id === createdEvent.id),
    "Published event appears in public attendee list"
  );

  // 4. Fill event (cap 1), then try lowering capacity below registered (cap 0/invalid, or cap 1 after 2) -> let's raise cap to 2, register 2, then try lowering to 1!
  await fetch(`${BASE}/api/staff/events/${createdEvent.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      title: "L2 Draft Test Event",
      description: "Testing draft visibility, waitlist, cancel, promote, undo, CSV",
      venue: "Cebu Business Park",
      date: todayManila,
      startTime: "10:00",
      endTime: "23:00",
      capacity: 2,
      status: "published",
    }),
  });

  const reg1Res = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: createdEvent.id,
      fullName: "First Attendee",
      email: "first.l2@example.com",
      mobile: "09171111111",
    }),
  });
  assert(reg1Res.status === 201, "First attendee registered");
  const { registration: reg1 } = await reg1Res.json();

  const reg2Res = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: createdEvent.id,
      fullName: "Second Attendee",
      email: "second.l2@example.com",
      mobile: "09172222222",
    }),
  });
  assert(reg2Res.status === 201, "Second attendee registered (event now full)");
  const { registration: reg2 } = await reg2Res.json();

  // Try lowering capacity below 2 -> blocked
  const lowerCapRes = await fetch(`${BASE}/api/staff/events/${createdEvent.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      title: "L2 Draft Test Event",
      description: "Testing draft visibility, waitlist, cancel, promote, undo, CSV",
      venue: "Cebu Business Park",
      date: todayManila,
      startTime: "10:00",
      endTime: "23:00",
      capacity: 1,
      status: "published",
    }),
  });
  assert(lowerCapRes.status === 400, "Lowering capacity below registered count is blocked");

  // 5. Join waitlist on full event -> position #1
  const wlRes = await fetch(`${BASE}/api/registrations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventId: createdEvent.id,
      fullName: "Waitlist Person",
      email: "waitlist.l2@example.com",
      mobile: "09173333333",
      joinWaitlist: true,
    }),
  });
  assert(wlRes.status === 201, "Waitlist registration succeeded");
  const { registration: wlReg } = await wlRes.json();
  assert(
    wlReg.status === "waitlisted" && wlReg.waitlistPosition === 1,
    "Waitlist status and position #1 returned"
  );

  // 6. Scan waitlisted ticket -> "On waitlist — not confirmed"
  const scanWl = await (
    await fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ eventId: createdEvent.id, ticketCode: wlReg.ticketCode }),
    })
  ).json();
  assert(
    scanWl.message === "On waitlist — not confirmed",
    "Scanning waitlisted ticket returns 'On waitlist — not confirmed'"
  );

  // 7. Attendee self-cancels reg1 -> frees 1 spot, scanning reg1 shows "Cancelled"
  const cancelRes = await fetch(`${BASE}/api/tickets/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ticketCode: reg1.ticketCode,
      contact: "first.l2@example.com",
    }),
  });
  assert(cancelRes.ok, "Attendee self-cancel succeeded");

  const scanCancelled = await (
    await fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ eventId: createdEvent.id, ticketCode: reg1.ticketCode }),
    })
  ).json();
  assert(scanCancelled.message === "Cancelled", "Scanning cancelled ticket shows 'Cancelled'");

  // 8. Promote waitlisted person -> now checks in successfully!
  const promoRes = await fetch(
    `${BASE}/api/staff/registrations/${wlReg.id}/promote`,
    { method: "POST", headers: { Cookie: cookie } }
  );
  assert(promoRes.ok, "Promoted first waitlisted person");

  const scanPromoted = await (
    await fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ eventId: createdEvent.id, ticketCode: wlReg.ticketCode }),
    })
  ).json();
  assert(
    scanPromoted.outcome === "checked_in" && scanPromoted.checkedInCount === 1,
    "Promoted attendee checks in successfully & live counter updates"
  );

  // 9. Try to cancel a checked-in registration -> blocked
  const cancelCheckedIn = await fetch(
    `${BASE}/api/staff/registrations/${wlReg.id}/cancel`,
    { method: "POST", headers: { Cookie: cookie } }
  );
  assert(
    cancelCheckedIn.status === 400,
    "Cancelling a checked-in registration is blocked"
  );

  // 10. Undo check-in -> ticket can be checked in again
  const undoRes = await fetch(
    `${BASE}/api/staff/registrations/${wlReg.id}/undo-checkin`,
    { method: "POST", headers: { Cookie: cookie } }
  );
  assert(undoRes.ok, "Undo check-in succeeded");

  const reCheckIn = await (
    await fetch(`${BASE}/api/staff/checkin`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ eventId: createdEvent.id, ticketCode: wlReg.ticketCode }),
    })
  ).json();
  assert(
    reCheckIn.outcome === "checked_in",
    "Ticket can be checked in again after undo"
  );

  // 11. CSV export returns valid UTF-8 BOM CSV with mobile preserved
  const csvRes = await fetch(
    `${BASE}/api/staff/events/${createdEvent.id}/export`,
    { headers: { Cookie: cookie } }
  );
  assert(csvRes.ok, "CSV export endpoint returns 200");
  const csvBuf = new Uint8Array(await csvRes.arrayBuffer());
  const hasBom = csvBuf[0] === 0xef && csvBuf[1] === 0xbb && csvBuf[2] === 0xbf;
  const csvText = new TextDecoder("utf-8").decode(csvBuf);
  assert(
    hasBom && csvText.includes("Waitlist Person") && csvText.includes('="09173333333"'),
    "CSV export includes UTF-8 BOM, attendee names, and Excel-safe PH mobile numbers"
  );

  // Ensure reg2 is still valid
  assert(Boolean(reg2.ticketCode), "Second attendee ticket intact");

  console.log("\nALL LEVEL 2 CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
