/**
 * Authentication controller.
 * Handles register, login, logout (client-side really), token refresh, and
 * the `me` endpoint. All write paths use bcrypt via the User model's
 * pre('validate') hook; logins compare with a constant-time check.
 */
import User from '../models/User.js';
import { signToken, verifyToken } from '../utils/tokenGenerator.js';
import {
  isValidEmail,
  isStrongPassword,
  ensureFields,
  PASSWORD_RULE_MESSAGE,
} from '../utils/validation.js';
import { ROLES } from '../config/constants.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// Standard shape for any endpoint that "issues" a session — keeps the
// frontend simple (always destructure { token, user }).
const buildResponse = (user) => ({
  token: signToken({ userId: user._id.toString(), role: user.role }),
  user: user.toJSON(),
});

// POST /api/auth/register
// Server-side validation is the security boundary; the form's checklist is UX.
export const register = asyncHandler(async (req, res) => {
  const { email, password, fullName, role, phone, bio, portfolioUrl } = req.body;

  const missing = ensureFields(req.body, ['email', 'password', 'fullName', 'role']);
  if (missing) return res.status(400).json({ error: missing });
  if (!isValidEmail(email)) return res.status(400).json({ error: 'Invalid email format' });
  if (!isStrongPassword(password))
    return res.status(400).json({ error: PASSWORD_RULE_MESSAGE });
  if (!Object.values(ROLES).includes(role))
    return res.status(400).json({ error: 'Invalid role' });

  // Check duplicate before insert so we return a clean 409 instead of relying
  // on the index error.
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const user = new User({ email, fullName, role, phone, bio, portfolioUrl });
  user.password = password; // virtual; pre('validate') hashes it
  await user.save();

  res.status(201).json(buildResponse(user));
});

// POST /api/auth/login
// The typeof guard blocks `{ "email": { "$gt": "" } }` style NoSQL injections
// from sneaking past mongoSanitize (which would leave an empty object).
export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const missing = ensureFields(req.body, ['email', 'password']);
  if (missing) return res.status(400).json({ error: missing });
  if (typeof email !== 'string' || typeof password !== 'string')
    return res.status(400).json({ error: 'email and password must be strings' });

  // .select('+passwordHash') overrides the schema's select:false.
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const ok = await user.comparePassword(password);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  res.json(buildResponse(user));
});

// POST /api/auth/logout
// JWTs are stateless — the real logout happens client-side when the token
// is removed from localStorage. This endpoint exists for symmetry / future
// blacklist support.
export const logout = asyncHandler(async (req, res) => {
  res.json({ message: 'Logged out — clear token client-side' });
});

// POST /api/auth/refresh-token
// Trade an unexpired token for a fresh one. Lets a long-lived session
// auto-extend without forcing re-login at the 1h mark.
export const refreshToken = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Token required' });
  try {
    const decoded = verifyToken(token);
    const user = await User.findById(decoded.userId);
    if (!user) return res.status(401).json({ error: 'User not found' });
    res.json(buildResponse(user));
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});

// GET /api/auth/me — current user profile, used after a page reload to
// re-hydrate the auth store.
export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: user.toJSON() });
});
