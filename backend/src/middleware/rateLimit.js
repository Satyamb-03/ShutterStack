/**
 * Rate-limit middleware.
 * Auth endpoints get a tighter cap (credential-stuffing target); everything
 * else is generous enough for a normal SPA. In test mode both become no-ops
 * so the suite isn't throttled.
 */
import rateLimit from 'express-rate-limit';

const passthrough = (req, res, next) => next();

const isTest = process.env.NODE_ENV === 'test';

export const authLimiter = isTest
  ? passthrough
  : rateLimit({
      windowMs: 60 * 1000,
      max: 10,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many auth attempts, try again in a minute' },
    });

export const apiLimiter = isTest
  ? passthrough
  : rateLimit({
      windowMs: 60 * 1000,
      max: 200,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests, slow down' },
    });
