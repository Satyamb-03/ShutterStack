/**
 * Express app composition.
 * Order matters: security headers → CORS → body parsing → request sanitisation
 * → logging → routes → 404 → error handler. Anything that needs to mutate the
 * request or block a request early must be registered before the routes.
 */
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';

import authRoutes from './routes/auth.routes.js';
import bookingRoutes from './routes/bookings.routes.js';
import packageRoutes from './routes/packages.routes.js';
import availabilityRoutes from './routes/availability.routes.js';
import notificationRoutes from './routes/notifications.routes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authLimiter, apiLimiter } from './middleware/rateLimit.js';

const app = express();

// Sets a battery of secure-default HTTP headers (CSP, HSTS, X-Frame-Options…).
app.use(helmet());

// Browser SPAs talk to us cross-origin during dev; lock the allowlist to the
// configured frontend URL.
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

// Strips MongoDB operators ($, .) out of req.body / req.params to neutralise
// the entire NoSQL-injection family.
app.use(mongoSanitize());

// Prevents HTTP Parameter Pollution (e.g. ?status=pending&status=confirmed).
app.use(hpp());

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// Friendly landing payload for anyone curling the root.
app.get('/', (req, res) => {
  res.json({
    name: 'ShutterStack API',
    version: '1.0.0',
    docs: 'See backend/postman-collection.json',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      bookings: '/api/bookings',
      packages: '/api/packages',
      availability: '/api/availability',
      notifications: '/api/notifications',
    },
  });
});

// Liveness probe — used by smoke tests and uptime checks.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routers. The rate limiter for /auth is tighter than the rest because login
// is the natural target for credential-stuffing attacks.
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/bookings', apiLimiter, bookingRoutes);
app.use('/api/packages', apiLimiter, packageRoutes);
app.use('/api/availability', apiLimiter, availabilityRoutes);
app.use('/api/notifications', apiLimiter, notificationRoutes);

// Catch-all for unmatched routes.
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Centralised error response shape — runs after any controller throws.
app.use(errorHandler);

export default app;
