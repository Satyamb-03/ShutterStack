/**
 * JWT helpers.
 * Thin wrapper around jsonwebtoken so the secret + expiry policy is configured
 * in one place. Tokens are signed HS256 with a long random secret from env.
 */
import jwt from 'jsonwebtoken';

// Sign a payload (typically { userId, role }) into a JWT.
export const signToken = (payload) =>
  jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });

// Throws on tampered or expired tokens — callers should try/catch.
export const verifyToken = (token) =>
  jwt.verify(token, process.env.JWT_SECRET);
