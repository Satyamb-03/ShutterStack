/**
 * TimeSlot model — a single bookable window on a photographer's calendar.
 * `isAvailable` flips to false when a booking claims the slot; the linked
 * booking is stored in `bookingId` so cancel/reject can free the slot
 * deterministically.
 */
import mongoose from 'mongoose';

const timeSlotSchema = new mongoose.Schema(
  {
    photographerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    startTime: { type: Date, required: true, index: true },
    endTime: { type: Date, required: true },
    duration: { type: Number, required: true, min: 15 },
    isAvailable: { type: Boolean, default: true, index: true },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
  },
  { timestamps: true }
);

// Compound index for the most common query: a photographer's calendar in
// chronological order.
timeSlotSchema.index({ photographerId: 1, startTime: 1 });

export default mongoose.model('TimeSlot', timeSlotSchema);
