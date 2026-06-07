/**
 * Availability controller — manages a photographer's bookable time slots.
 * Read is public (clients browsing slots before booking); create/delete are
 * photographer-only. A slot tied to an active booking cannot be deleted —
 * the booking must be cancelled first so the slot is freed.
 */
import TimeSlot from '../models/TimeSlot.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ensureFields } from '../utils/validation.js';

// GET /api/availability — filter by photographer, date range, available-only.
export const getAvailability = asyncHandler(async (req, res) => {
  const { photographerId, from, to, availableOnly } = req.query;
  const filter = {};
  if (photographerId) filter.photographerId = photographerId;
  if (availableOnly === 'true') filter.isAvailable = true;
  if (from || to) {
    filter.startTime = {};
    if (from) filter.startTime.$gte = new Date(from);
    if (to) filter.startTime.$lte = new Date(to);
  }
  const slots = await TimeSlot.find(filter).sort({ startTime: 1 });
  res.json(slots);
});

// POST /api/availability — photographer adds a slot. endTime is derived from
// startTime + duration so the photographer only enters two values.
export const createAvailability = asyncHandler(async (req, res) => {
  const { startTime, duration } = req.body;
  const missing = ensureFields(req.body, ['startTime', 'duration']);
  if (missing) return res.status(400).json({ error: missing });

  const start = new Date(startTime);
  if (Number.isNaN(start.getTime()))
    return res.status(400).json({ error: 'Invalid startTime' });
  const end = new Date(start.getTime() + duration * 60_000);

  const slot = await TimeSlot.create({
    photographerId: req.user.id,
    startTime: start,
    endTime: end,
    duration,
    isAvailable: true,
  });
  res.status(201).json(slot);
});

// DELETE /api/availability/:id — owner-only, and only if no booking exists.
export const deleteAvailability = asyncHandler(async (req, res) => {
  const slot = await TimeSlot.findById(req.params.id);
  if (!slot) return res.status(404).json({ error: 'Slot not found' });
  if (slot.photographerId.toString() !== req.user.id)
    return res.status(403).json({ error: 'Not authorized' });
  if (slot.bookingId)
    return res.status(409).json({ error: 'Slot has an active booking — cancel it first' });
  await slot.deleteOne();
  res.json({ message: 'Slot deleted' });
});
