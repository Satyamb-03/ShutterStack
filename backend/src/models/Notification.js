/**
 * Notification model — the in-app inbox.
 * Every important event (booking created/approved/rejected/cancelled/rescheduled)
 * writes one row. The frontend bell polls this collection; the web-push
 * delivery channel is a separate, best-effort sender.
 */
import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: { type: String, required: true },   // machine-readable event name
    title: { type: String, required: true },  // shown bold in the dropdown
    message: { type: String, required: true },
    data: { type: Object, default: {} },      // arbitrary context, e.g. { bookingId }
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

export default mongoose.model('Notification', notificationSchema);
