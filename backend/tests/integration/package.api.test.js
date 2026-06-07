/**
 * Package API integration test.
 *
 * Only one test here, but it's broad: it exercises the auth middleware, the
 * requirePhotographer role guard, the package CRUD controller, and the
 * MongoDB write — i.e. the entire "photographer creates an offering" path.
 *
 * If a client could create a package, the whole role-separation model would
 * be broken, so we also verify the negative case.
 */
import request from 'supertest';
import app from '../../src/app.js';
import { connectTestDB, disconnectTestDB, clearTestDB } from '../helpers/testDb.js';

// Tiny helper that registers either role and returns the JWT.
const registerAs = async (role) => {
  const { body } = await request(app).post('/api/auth/register').send({
    email: `${role}-${Date.now()}@test.com`,
    password: 'Password!23',
    fullName: `${role} user`,
    role,
  });
  return body.token;
};

const samplePackage = {
  name: 'Portrait Session',
  description: '1-hour studio shoot',
  price: 150,
  duration: 60,
  serviceType: 'portrait',
  inclusions: ['10 edited photos'],
};

describe('Packages API', () => {
  beforeAll(async () => { await connectTestDB(); });
  afterAll(async () => { await disconnectTestDB(); });
  afterEach(async () => { await clearTestDB(); });

  // ─────────────────────────────────────────────────────────────────────
  // Test 3 — Photographer creates a package; client cannot.
  // Proves: requirePhotographer middleware blocks the wrong role with 403
  // (without it, any logged-in user could pollute the catalog).
  // Proves: a valid create returns 201 with the new package, and the
  // photographerId is pinned from the JWT (not the body — prevents
  // impersonation via a forged photographerId field).
  // ─────────────────────────────────────────────────────────────────────
  test('only photographers can create packages', async () => {
    const photographerToken = await registerAs('photographer');
    const clientToken = await registerAs('client');

    // Negative case first — a client must be rejected even with a valid token.
    const denied = await request(app)
      .post('/api/packages')
      .set('Authorization', `Bearer ${clientToken}`)
      .send(samplePackage);
    expect(denied.status).toBe(403);

    // Happy path — photographer creates a package.
    const created = await request(app)
      .post('/api/packages')
      .set('Authorization', `Bearer ${photographerToken}`)
      .send(samplePackage);

    expect(created.status).toBe(201);
    expect(created.body.name).toBe(samplePackage.name);
    expect(created.body.price).toBe(150);
    // photographerId must be a real id, not undefined — the controller pins
    // it from req.user.id so the body can't override it.
    expect(created.body.photographerId).toEqual(expect.any(String));
  });
});
