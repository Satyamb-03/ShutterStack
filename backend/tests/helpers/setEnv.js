/**
 * Jest globalSetup-style env priming.
 *
 * Registered via package.json → jest.setupFiles, so it runs BEFORE any test
 * module is imported. This is critical: app.js reads process.env at import
 * time (rate limiter, morgan), so the test env must be set before then.
 *
 * NODE_ENV=test:
 *   - rateLimit.js returns no-op middleware (otherwise 11+ rapid logins would 429)
 *   - morgan is skipped (keeps test output clean)
 *   - errorHandler silences stack traces
 *
 * The JWT_SECRET here is unique to the test suite and never used in prod.
 */
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_only_for_unit_tests_keep_long_enough';
process.env.JWT_EXPIRES_IN = '1h';
process.env.FRONTEND_URL = 'http://localhost:5173';
