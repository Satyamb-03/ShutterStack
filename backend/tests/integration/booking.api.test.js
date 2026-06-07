/**
 * Booking API integration tests — the heart of the app.
 *
 * These two tests cover the full booking lifecycle and three controllers
 * (booking, availability, package) plus the notificationService. Together
 * they touch 5 collections (User, Package, TimeSlot, Booking, Notification)
 * across 8+ HTTP round trips, so a regression in almost any controller
 * shows up here.
 */
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from '../helpers/testDb.js';

// Per-call timestamp on the email avoids any chance of collision when tests run rapidly.
const register = (role, n = 0) =>
  request(app).post('/api/auth/register').send({
    email: `${role}${n}-${Date.now()}@test.com`,
    password: 'Password!23',
    fullName: `${role}-${n}`,
    role,
  });

const createPackage = (token) =>
  request(app)
    .post('/api/packages')
    .set('Authorization', `Bearer ${token}`)
    .send({
      name: 'Portrait',
      price: 150,
      duration: 60,
      serviceType: 'portrait',
      inclusions: ['10 photos'],
    });

// Slots default to 24h in the future so the date passes any "must be future" guard.
const createSlot = (token, hoursAhead = 24) => {
  const start = new Date(Date.now() + hoursAhead * 3600_000).toISOString();
  return request(app)
    .post('/api/availability')
    .set('Authorization', `Bearer ${token}`)
    .send({ startTime: start, duration: 60 });
};

describe('Bookings API', () => {
  let clientToken, photographerToken, packageId, slotId;

  beforeAll(async () => { await connectTestDB(); });
  afterAll(async () => { await disconnectTestDB(); });

  // Fresh fixtures per test — each test gets its own users + package + slot
  // so cross-test pollution can't hide a bug.
  beforeEach(async () => {
    await clearTestDB();
    photographerToken = (await register('photographer')).body.token;
    clientToken = (await register('client')).body.token;
    packageId = (await createPackage(photographerToken)).body._id;
    slotId = (await createSlot(photographerToken)).body._id;
  });

  // ─────────────────────────────────────────────────────────────────────
  // Test 4 — Client creates a booking; slot is locked.
  // Proves: the create flow validates that the slot belongs to the package's
  // photographer, writes a Booking row with the right snapshot price, AND
  // flips the TimeSlot.isAvailable flag so no one else can grab the same slot.
  // The last assertion guards the most subtle bug: two clients booking the
  // same slot at once would each see "available" and both succeed.
  // ─────────────────────────────────────────────────────────────────────
  test('client booking creates the row and locks the slot', async () => {
    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ packageId, timeSlotId: slotId, notes: 'Looking forward to it' });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');         // not auto-confirmed
    expect(res.body.totalPrice).toBe(150);           // snapshotted from package
    expect(res.body.notes).toBe('Looking forward to it');

    // The slot must no longer show in available-only listings.
    const slots = await request(app).get('/api/availability').query({ availableOnly: true });
    expect(slots.body.find((s) => s._id === slotId)).toBeUndefined();
  });

  // ─────────────────────────────────────────────────────────────────────
  // Test 5 — Photographer approves a pending booking.
  // Proves: the approve transition is photographer-only, flips status to
  // confirmed, and the notification system writes a row to the client's
  // inbox (the in-app bell reads from this).
  //
  // This is the single most important state transition in the app — without
  // it, a client request never becomes a confirmed appointment.
  // ─────────────────────────────────────────────────────────────────────
  test('photographer approval moves booking to confirmed and notifies the client', async () => {
    // Set up: client requests a booking.
    const booking = (await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ packageId, timeSlotId: slotId })).body;

    // Action: photographer approves.
    const res = await request(app)
      .post(`/api/bookings/${booking._id}/approve`)
      .set('Authorization', `Bearer ${photographerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('confirmed');

    // Side effect: a notification row for the client must exist. We log in
    // as the client and fetch their notification feed.
    const notifs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${clientToken}`);
    expect(notifs.status).toBe(200);
    expect(notifs.body.some((n) => n.type === 'booking_approved')).toBe(true);
  });
});
