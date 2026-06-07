/**
 * Booking controller — the heart of the app.
 *
 * Lifecycle: pending → confirmed → completed
 *                   ↘ cancelled (by either party)
 *                   ↘ rejected  (by photographer)
 *
 * Every state transition that changes slot availability is mirrored on the
 * TimeSlot (isAvailable + bookingId) so the two collections stay in sync.
 * Every transition also fires a notification to the other party.
 */
import Booking from '../models/Booking.js';
import Package from '../models/Package.js';
import TimeSlot from '../models/TimeSlot.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ensureFields } from '../utils/validation.js';
import { BOOKING_STATUS, ROLES } from '../config/constants.js';
import { sendNotification } from '../services/notificationService.js';

// One populate chain reused everywhere — keeps responses consistent.
const populateBooking = (q) =>
  q
    .populate('packageId')
    .populate('photographerId', 'fullName email')
    .populate('clientId', 'fullName email')
    .populate('timeSlotId');

// POST /api/bookings — client requests a session.
// Validates the slot belongs to the package's photographer, locks the slot,
// and notifies the photographer. Status starts pending until approved.
export const createBooking = asyncHandler(async (req, res) => {
  const { packageId, timeSlotId, notes } = req.body;
  const missing = ensureFields(req.body, ['packageId', 'timeSlotId']);
  if (missing) return res.status(400).json({ error: missing });

  const pkg = await Package.findById(packageId);
  if (!pkg) return res.status(404).json({ error: 'Package not found' });

  const slot = await TimeSlot.findById(timeSlotId);
  if (!slot) return res.status(404).json({ error: 'Time slot not found' });
  if (!slot.isAvailable)
    return res.status(409).json({ error: 'Time slot already booked' });
  if (slot.photographerId.toString() !== pkg.photographerId.toString())
    return res.status(400).json({ error: 'Slot does not belong to package photographer' });

  // Snapshot the price — guard against later package edits altering this booking's cost.
  const booking = await Booking.create({
    clientId: req.user.id,
    photographerId: pkg.photographerId,
    packageId: pkg._id,
    timeSlotId: slot._id,
    bookingDate: slot.startTime,
    totalPrice: pkg.price,
    notes: notes || '',
    status: BOOKING_STATUS.PENDING,
  });

  // Lock the slot so no one else can grab it.
  slot.isAvailable = false;
  slot.bookingId = booking._id;
  await slot.save();

  await sendNotification(pkg.photographerId, {
    type: 'booking_created',
    title: 'New booking request',
    message: `${pkg.name} on ${slot.startTime.toLocaleString()}`,
    data: { bookingId: booking._id.toString() },
  });

  const populated = await populateBooking(Booking.findById(booking._id));
  res.status(201).json(populated);
});

// GET /api/bookings — list bookings for the current user.
// Photographers see "their photographer side"; clients see what they booked.
export const getMyBookings = asyncHandler(async (req, res) => {
  const filter =
    req.user.role === ROLES.PHOTOGRAPHER
      ? { photographerId: req.user.id }
      : { clientId: req.user.id };
  if (req.query.status) filter.status = req.query.status;

  const bookings = await populateBooking(Booking.find(filter)).sort({ createdAt: -1 });
  res.json(bookings);
});

// GET /api/bookings/:id — single booking, only visible to the two participants.
export const getBookingById = asyncHandler(async (req, res) => {
  const booking = await populateBooking(Booking.findById(req.params.id));
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const isOwner =
    booking.clientId._id.toString() === req.user.id ||
    booking.photographerId._id.toString() === req.user.id;
  if (!isOwner) return res.status(403).json({ error: 'Not authorized' });

  res.json(booking);
});

// PUT /api/bookings/:id — client reschedules.
// Frees the old slot, locks the new slot, resets status to pending so the
// photographer re-approves.
export const updateBooking = asyncHandler(async (req, res) => {
  const { timeSlotId, notes } = req.body;
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });
  if (booking.clientId.toString() !== req.user.id)
    return res.status(403).json({ error: 'Only the client can reschedule' });
  if ([BOOKING_STATUS.CANCELLED, BOOKING_STATUS.COMPLETED].includes(booking.status))
    return res.status(409).json({ error: `Cannot reschedule a ${booking.status} booking` });

  if (timeSlotId && timeSlotId !== booking.timeSlotId.toString()) {
    const newSlot = await TimeSlot.findById(timeSlotId);
    if (!newSlot) return res.status(404).json({ error: 'New time slot not found' });
    if (!newSlot.isAvailable)
      return res.status(409).json({ error: 'New time slot already booked' });
    if (newSlot.photographerId.toString() !== booking.photographerId.toString())
      return res.status(400).json({ error: 'Slot belongs to a different photographer' });

    // Two-step swap: free the old slot, then lock the new one. Done sequentially
    // so a failure halfway leaves no slot orphaned in an inconsistent state.
    const oldSlot = await TimeSlot.findById(booking.timeSlotId);
    if (oldSlot) {
      oldSlot.isAvailable = true;
      oldSlot.bookingId = null;
      await oldSlot.save();
    }
    newSlot.isAvailable = false;
    newSlot.bookingId = booking._id;
    await newSlot.save();

    booking.timeSlotId = newSlot._id;
    booking.bookingDate = newSlot.startTime;
    booking.status = BOOKING_STATUS.PENDING; // needs re-approval
  }

  if (notes !== undefined) booking.notes = notes;
  await booking.save();

  await sendNotification(booking.photographerId, {
    type: 'booking_updated',
    title: 'Booking rescheduled',
    message: `A client rescheduled booking ${booking._id}`,
    data: { bookingId: booking._id.toString() },
  });

  const populated = await populateBooking(Booking.findById(booking._id));
  res.json(populated);
});

// DELETE /api/bookings/:id — either participant cancels.
// Notification fires to whichever party DID NOT cancel.
export const cancelBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found' });

  const isParticipant =
    booking.clientId.toString() === req.user.id ||
    booking.photographerId.toString() === req.user.id;
  if (!isParticipant) return res.status(403).json({ error: 'Not authorized' });

  // Idempotent — double-cancels don't error.
  if (booking.status === BOOKING_STATUS.CANCELLED)
    return res.json({ message: 'Already cancelled', booking });

  booking.status = BOOKING_STATUS.CANCELLED;
  await booking.save();

  // Free the slot so someone else can grab it.
  const slot = await TimeSlot.findById(booking.timeSlotId);
  if (slot) {
    slot.isAvailable = true;
    slot.bookingId = null;
    await slot.save();
  }

  const notifyUser =
    booking.clientId.toString() === req.user.id
      ? booking.photographerId
      : booking.clientId;
  await sendNotification(notifyUser, {
    type: 'booking_cancelled',
    title: 'Booking cancelled',
    message: `Booking ${booking._id} was cancelled`,
    data: { bookingId: booking._id.toString() },
  });

  res.json({ message: 'Booking cancelled', booking });
});

// GET /api/bookings/photographer/pending — the photographer's inbox.
export const getPendingBookings = asyncHandler(async (req, res) => {
  const bookings = await populateBooking(
    Booking.find({ photographerId: req.user.id, status: BOOKING_STATUS.PENDING })
  ).sort({ createdAt: 1 });
  res.json(bookings);
});

// Factory for approve/reject — they share almost all logic except the target
// status, the notification copy, and whether the slot is freed.
const setStatus = (newStatus, notifPayload) =>
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found' });
    if (booking.photographerId.toString() !== req.user.id)
      return res.status(403).json({ error: 'Only the photographer can do this' });
    if (booking.status !== BOOKING_STATUS.PENDING)
      return res.status(409).json({ error: `Booking is already ${booking.status}` });

    booking.status = newStatus;
    await booking.save();

    // Rejecting releases the slot back to the pool; approving keeps it locked.
    if (newStatus === BOOKING_STATUS.REJECTED) {
      const slot = await TimeSlot.findById(booking.timeSlotId);
      if (slot) {
        slot.isAvailable = true;
        slot.bookingId = null;
        await slot.save();
      }
    }

    await sendNotification(booking.clientId, {
      type: notifPayload.type,
      title: notifPayload.title,
      message: `Booking ${booking._id} ${newStatus}`,
      data: { bookingId: booking._id.toString() },
    });

    res.json(booking);
  });

export const approveBooking = setStatus(BOOKING_STATUS.CONFIRMED, {
  type: 'booking_approved',
  title: 'Booking confirmed',
});

export const rejectBooking = setStatus(BOOKING_STATUS.REJECTED, {
  type: 'booking_rejected',
  title: 'Booking rejected',
});
