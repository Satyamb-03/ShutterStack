/**
 * Authentication + authorisation middleware.
 *
 * `auth` extracts and verifies the JWT, attaching { id, role } to req.user.
 * `requireRole(role)` is a factory that gates a route by role; the two
 * pre-built helpers cover the only two roles in the system.
 */
import { verifyToken } from '../utils/tokenGenerator.js';
import { ROLES } from '../config/constants.js';

// Read the Bearer token, verify it, attach the decoded identity. 401 on any
// failure — we never leak why (expired vs bad signature vs missing) since
// that helps attackers more than users.
export const auth = (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'No token provided' });
    const decoded = verifyToken(token);
    req.user = { id: decoded.userId, role: decoded.role };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Higher-order middleware. Compose with `auth`: router.post(..., auth, requirePhotographer, ctrl).
export const requireRole = (role) => (req, res, next) => {
  if (!req.user || req.user.role !== role) {
    return res.status(403).json({ error: `Only ${role}s can access this` });
  }
  next();
};

export const requirePhotographer = requireRole(ROLES.PHOTOGRAPHER);
export const requireClient = requireRole(ROLES.CLIENT);
