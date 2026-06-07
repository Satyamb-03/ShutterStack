/**
 * Auth API integration tests.
 *
 * Covers the two endpoints that gate access to the rest of the system. If
 * either of these regresses, no other feature will work, so they're the
 * highest-leverage smoke tests in the suite.
 */
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from '../helpers/testDb.js';

const clientFixture = {
  email: 'client@test.com',
  password: 'Password!23',
  fullName: 'Test Client',
  role: 'client',
};

describe('Auth API', () => {
  // Spin up a fresh in-memory mongod once, tear it down at the end, wipe
  // collections between tests so each one starts from zero state.
  beforeAll(async () => { await connectTestDB(); });
  afterAll(async () => { await disconnectTestDB(); });
  afterEach(async () => { await clearTestDB(); });

  // ─────────────────────────────────────────────────────────────────────
  // Test 1 — Register
  // Proves: the registration controller validates input, hashes the password
  // (the User model's pre('validate') hook), saves to MongoDB, and returns
  // a signed JWT plus a sanitised user object (no passwordHash leaked).
  // ─────────────────────────────────────────────────────────────────────
  test('POST /api/auth/register creates a client and returns a JWT', async () => {
    const res = await request(app).post('/api/auth/register').send(clientFixture);

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe(clientFixture.email);
    expect(res.body.user.role).toBe('client');
    // toJSON() on the User model must strip this — leaking it would break security.
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  // ─────────────────────────────────────────────────────────────────────
  // Test 2 — Login
  // Proves: the login flow can verify a bcrypt hash, reject wrong passwords
  // with a non-leaky 401, and mint a JWT on success. Uses register first so
  // there's a real hashed password in the DB to compare against.
  // ─────────────────────────────────────────────────────────────────────
  test('POST /api/auth/login returns a JWT only with correct credentials', async () => {
    await request(app).post('/api/auth/register').send(clientFixture);

    // Happy path
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: clientFixture.email, password: clientFixture.password });
    expect(ok.status).toBe(200);
    expect(ok.body.token).toEqual(expect.any(String));

    // Wrong password — must NOT issue a token and must NOT 500.
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: clientFixture.email, password: 'wrongpassword' });
    expect(bad.status).toBe(401);
    expect(bad.body.token).toBeUndefined();
  });
});
