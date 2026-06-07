/**
 * Frozen enums used across the API.
 * Centralising them here keeps schemas, controllers, and tests aligned —
 * adding a new role or status changes one file, not five.
 */

export const ROLES = Object.freeze({
  CLIENT: 'client',
  PHOTOGRAPHER: 'photographer',
});

export const BOOKING_STATUS = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  REJECTED: 'rejected',
});

export const SERVICE_TYPES = Object.freeze([
  'portrait',
  'event',
  'family',
  'wedding',
  'corporate',
  'product',
]);
