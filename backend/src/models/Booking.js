/**
 * Booking model — joins a client, photographer, package, and time slot
 * together with a lifecycle status (pending → confirmed → completed, with
 * cancelled / rejected as terminal off-ramps).
 *
 * `totalPrice` is snapshotted at creation so subsequent package price changes
 * don't retroactively alter what the client agreed to pay.
 */
import mongoose from 'mongoose';
import { BOOKING_STATUS } from '../config/constants.js';

const bookingSchema = new mongoose.Schema(
  {
    clientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    photographerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    packageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      required: true,
    },
    timeSlotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TimeSlot',
      required: true,
    },
    bookingDate: { type: Date, required: true },
    status: {
      type: String,
      enum: Object.values(BOOKING_STATUS),
      default: BOOKING_STATUS.PENDING,
      index: true,
    },
    totalPrice: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
  },
  { timestamps: true }
);

// Compound indexes for the two list queries we run most often.
bookingSchema.index({ clientId: 1, status: 1 });
bookingSchema.index({ photographerId: 1, status: 1 });

export default mongoose.model('Booking', bookingSchema);
