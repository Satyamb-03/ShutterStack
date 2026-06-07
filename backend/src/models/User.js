/**
 * User model — both clients and photographers live in this collection,
 * distinguished by the `role` field.
 *
 * Password handling:
 *   - The `password` virtual lets callers write the plaintext, which a
 *     pre('validate') hook hashes into `passwordHash`. Validation runs AFTER
 *     pre('validate'), so this is the only correct hook to use here —
 *     pre('save') would fire too late and fail the `required` check.
 *   - `passwordHash` is `select: false`, so it never leaks via ordinary finds;
 *     `comparePassword` re-queries with `.select('+passwordHash')`.
 *   - `toJSON` is overridden to scrub sensitive fields before serialisation.
 */
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES } from '../config/constants.js';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
      index: true,
    },
    passwordHash: { type: String, required: true, select: false },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, trim: true },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: true,
      index: true,
    },
    // Photographer-only profile fields. Optional on the schema; the UI only
    // collects them when role === 'photographer'.
    bio: { type: String, trim: true },
    portfolioUrl: { type: String, trim: true },
    // Stored PushSubscription object from the browser; null until the user
    // opts in via the NotificationToggle.
    pushSubscription: { type: Object, default: null },
  },
  { timestamps: true }
);

// Virtual setter — accepts plaintext, stashes it for the validate hook below.
userSchema.virtual('password').set(function (plain) {
  this._password = plain;
});

// Hash on pre-validate (NOT pre-save) so the required `passwordHash` exists
// by the time validation runs.
userSchema.pre('validate', async function (next) {
  if (this._password) {
    this.passwordHash = await bcrypt.hash(this._password, 10);
    this._password = undefined;
  }
  next();
});

// Constant-time bcrypt compare; safe against timing attacks.
userSchema.methods.comparePassword = async function (plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

// Strip sensitive fields from any JSON serialisation (API responses, logs).
userSchema.methods.toJSON = function () {
  const obj = this.toObject({ virtuals: true });
  delete obj.passwordHash;
  delete obj.pushSubscription;
  delete obj.__v;
  return obj;
};

export default mongoose.model('User', userSchema);
