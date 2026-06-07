/**
 * Input-validation primitives used by controllers.
 * Server-side checks are the security boundary — the client-side rules in
 * Register.jsx are UX only and could be bypassed.
 */

const EMAIL_RE = /^\S+@\S+\.\S+$/;

// Strong password policy: ≥8 chars with at least one letter, digit, and special.
const PASSWORD_RE = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

export const isValidEmail = (email) =>
  typeof email === 'string' && EMAIL_RE.test(email);

export const isStrongPassword = (password) =>
  typeof password === 'string' && PASSWORD_RE.test(password);

// Shown to the user when the password rule fails — also asserted in tests.
export const PASSWORD_RULE_MESSAGE =
  'Password must be at least 8 characters and include a letter, a number, and a special character';

// Returns null if all required fields are present and non-empty,
// otherwise a human-readable message listing the missing ones.
export const ensureFields = (obj, fields) => {
  const missing = fields.filter((f) => obj[f] === undefined || obj[f] === null || obj[f] === '');
  return missing.length ? `Missing required fields: ${missing.join(', ')}` : null;
};
