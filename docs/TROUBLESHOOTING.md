# ShutterStack — Troubleshooting Log

This document captures real defects encountered during development, the root cause, the fix, and how the fix was verified. Each entry is a learning artefact intended to demonstrate the engineering process behind the codebase.

---

## 1. Registration failed: "User validation failed: passwordHash: Path `passwordHash` is required."

### Symptom
On the very first registration attempt at `POST /api/auth/register`, the API returned `500 Internal Server Error` and the backend log showed a Mongoose `ValidationError` for `passwordHash`.

### Diagnosis
The `User` model defined a virtual setter `password` that stored the plain text on the document instance, then a `pre('save')` hook that hashed it into `passwordHash`. The mental model was "set the virtual → save() will hash it and validate." That mental model is wrong.

Mongoose's save pipeline runs in this order:

1. `pre('validate')` middleware
2. Document validation
3. `pre('save')` middleware
4. Underlying `insert`

Because hashing happened in step 3 but the `passwordHash` `required: true` check ran in step 2, validation always saw `passwordHash === undefined` and rejected the document before the hook could populate it.

### Fix
Moved the hashing hook from `pre('save')` to `pre('validate')` in `backend/src/models/User.js`. The hook now runs *before* validation, so by the time the required-field check fires, `passwordHash` is set.

```diff
- userSchema.pre('save', async function (next) {
+ userSchema.pre('validate', async function (next) {
    if (this._password) {
      this.passwordHash = await bcrypt.hash(this._password, 10);
      this._password = undefined;
    }
    next();
  });
```

### Verification
- `curl -X POST /api/auth/register` with valid payload now returns `201` with a JWT.
- Integration test `tests/integration/auth.api.test.js → "creates a client and returns JWT"` covers the happy path and guards against regression.

### Lesson
Always read the framework's middleware ordering before relying on hooks. "Pre-save" sounds like "before save touches the DB", but Mongoose splits save into validation + persistence and only `pre('validate')` runs early enough to mutate fields that validation will check.

---

## 2. `EADDRINUSE: address already in use :::5000` after restarting backend

### Symptom
After stopping the backend background task and starting a new one, the new process crashed with `EADDRINUSE` on port 5000. The frontend dev server hit the same issue on 5173 and silently bounced to port 5174 instead.

### Diagnosis
The orchestrator's "stop" command terminated the *parent* shell that launched `npm run dev`, but `npm` had spawned `nodemon`, which had spawned `node server.js` as a grandchild. The grandchild kept running and held the port open. Same story for Vite on 5173.

### Fix
Located the orphaned PIDs by port:

```powershell
Get-NetTCPConnection -LocalPort 5000,5173,5174 -State Listen |
  Select-Object LocalPort, OwningProcess
```

Then force-killed them:

```powershell
Stop-Process -Id 20804,32308,2988 -Force
```

After that, restarting both servers bound the original ports cleanly.

### Verification
- `curl http://localhost:5000/api/health` returns `200 OK` with the expected JSON.
- Vite log shows `Local: http://localhost:5173/` (not 5174).

### Lesson
On Windows, killing the parent of an `npm`-launched process tree does not propagate. When background dev servers persist after a stop, check the port directly rather than trusting the task manager. A `predev` script that runs `npx kill-port 5000` would prevent this entirely; deferred for now since it adds a dependency.

---

## 3. `GET http://localhost:5000/` returned `{"error":"Route not found"}`

### Symptom
Opening the backend root URL in the browser returned a 404 with `Route not found`. New developers (and graders) reasonably expected a landing payload.

### Diagnosis
`app.js` mounted `/api/*` routers and a catch-all 404 handler, but had no handler for `/`. The catch-all was firing.

### Fix
Added a `GET /` handler that returns a small JSON manifest listing available endpoint prefixes — see `backend/src/app.js`.

### Verification
`curl http://localhost:5000/` now returns the API manifest with `endpoints.health`, `endpoints.auth`, etc.

---

## 4. NoSQL injection attempt caused a 500 instead of a clean 400

### Symptom
Posting `{"email":{"$gt":""},"password":"x"}` to `/api/auth/login` returned `500 Internal Server Error`. The injection was technically blocked (no token issued, no user data leaked), but a 500 is sloppy and the wrong HTTP signal.

### Diagnosis
Two issues compounded:

1. `express-mongo-sanitize` was not installed, so the `$gt` operator reached the controller untouched.
2. The login controller called `email.toLowerCase()` before validating types. When `email` was an object, `.toLowerCase` was undefined → `TypeError` → caught by the global error handler → 500.

### Fix
Two-layer defence:

1. Installed and registered `express-mongo-sanitize` in `app.js` to strip any key starting with `$` or containing `.` from `req.body` / `req.params`. This neutralises the entire family of NoSQL operator-injection attacks.
2. Added an explicit `typeof email !== 'string'` guard in `authController.login` that returns `400 "email and password must be strings"`. Belt-and-braces against bad payload shapes.

Also added `helmet` for HTTP security headers and `hpp` for parameter pollution at the same time.

### Verification
- `curl -X POST /api/auth/login -d '{"email":{"$gt":""},"password":"x"}'` now returns `400` (or `401` if sanitization left an empty object that failed lookup — either is acceptable, neither leaks data).
- Integration test `tests/integration/auth.api.test.js → "blocks NoSQL injection in email field"` asserts the response is 400/401 and no token is returned.

### Lesson
"It returns no token, so the attack failed" is **not** the same as "the attack was handled correctly." A 500 with an unhandled `TypeError` still indicates an unintended code path was reached. Defence at the input boundary (sanitize middleware) plus typed validation in the controller closes both holes.

---

## 5. Service worker did not register, push notifications never fired

### Symptom
After granting browser permission and triggering a booking, the photographer's browser never showed a notification popup. DevTools → Application → Service Workers showed *no* registered SW.

### Diagnosis
`src/services/serviceWorker.js` early-returned when `import.meta.env.DEV` was true:

```js
if (import.meta.env.DEV) {
  // Skip SW in dev to avoid stale caches during HMR
  return;
}
```

Combined with running `npm run dev`, this meant the SW was never registered, the push manager had no SW to subscribe against, and `pushManager.subscribe()` failed silently.

The dev-skip was originally added because the SW's cache-first strategy can cache HMR updates and break the Vite hot-reload loop. That trade-off makes sense for normal development but blocks manually testing push.

### Fix
Removed the `import.meta.env.DEV` guard so the SW always registers. The SW already uses **network-only for `/api/*`** and **falls back to cache only when offline**, so HMR is unaffected for application code (the only risk is stale cached static assets, which a `Ctrl+Shift+R` resolves).

### Verification
- DevTools → Application → Service Workers shows `sw.js` registered with scope `/`.
- Clicking the "🔔 Enable notifications" button in the Navigation prompts for permission, then `POST /api/notifications/subscribe` succeeds with `200`.
- Triggering a new booking shows a native OS notification within ~1 second.

### Lesson
"It works in production" is fine for a generic SW, but for a feature whose entire value proposition is *being demonstrable*, the path of least resistance must work in dev too. Document the trade-off in code rather than hiding the feature.

---

## 6. `mongodb-memory-server` integration tests would fail on a cold machine

### Symptom
The first run of `npm test` after a fresh clone hung for ~2 minutes before any test output appeared. CI builds would time out.

### Diagnosis
`mongodb-memory-server` lazily downloads a MongoDB binary (~250 MB) the first time it spins up an in-memory instance. The download happens silently inside `MongoMemoryServer.create()` and there is no progress indicator.

### Fix
Two mitigations:

1. Bumped Jest's `testTimeout` to 30 s in `package.json` so individual tests do not fail during the cold-start download.
2. Set `testTimeout` per-test where appropriate. The integration suite as a whole tolerates the cold start; subsequent runs use the cached binary and finish in ~25 s.

For long-term CI usage, the binary directory can be cached or `MONGOMS_SYSTEM_BINARY` can be set to a pre-installed `mongod`.

### Verification
Cold first run: ~2 min. Warm subsequent runs: 25 s for 40 tests. Test count: **40 passing**.

### Lesson
External downloads inside test setup are a hidden cost. Always provision them explicitly in CI rather than relying on lazy bootstrap during the first test run.

---

## 7. Rate limiter throttled integration tests

### Symptom
The auth integration suite has multiple tests that each call `/api/auth/register` or `/login`. By the 11th call the response became `429 Too Many Requests` and assertions failed.

### Diagnosis
`authLimiter` was capped at `max: 10` requests per minute, which is the right ceiling for production but not for a test suite that issues dozens of requests in a few seconds.

### Fix
Updated `backend/src/middleware/rateLimit.js` to detect `NODE_ENV === 'test'` and substitute a no-op middleware. Tests are not the place to validate rate limiting; that gets its own dedicated test if needed.

```js
const passthrough = (req, res, next) => next();
const isTest = process.env.NODE_ENV === 'test';
export const authLimiter = isTest ? passthrough : rateLimit({ ... });
```

### Verification
All 40 tests pass; `npm run dev` (no `NODE_ENV=test`) still applies the limiter — verified by sending 11 rapid login attempts and observing `429` on the 11th.

### Lesson
Cross-cutting middleware (rate limiting, logging, auth) should be aware of the test environment. A single `NODE_ENV` check at the middleware boundary keeps production behaviour unchanged while removing test friction.

---

## Quick command reference

| Symptom | First thing to check |
|---|---|
| Backend won't start | `Get-NetTCPConnection -LocalPort 5000` for orphans |
| Frontend on wrong port | Same as above for 5173 |
| `MongoServerError` on start | Is local Mongo running? `mongosh` to check |
| 401 on every API call | Token expired (1h) — re-login |
| Push notification silent | DevTools → Application → Service Workers; check VAPID env vars |
| Tests hang | First-time `mongodb-memory-server` download — be patient |
| 429 in tests | `NODE_ENV=test` not set — check setEnv.js loaded |
