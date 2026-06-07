/**
 * Notification controller — backs the in-app bell and the push-subscribe flow.
 * All routes are auth-gated; the user can only see/modify their own
 * notifications and their own push subscription.
 */
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { asyncHandler } from '../utils/asyncHandler.js';

// POST /api/notifications/subscribe — store the browser PushSubscription on the user.
export const subscribe = asyncHandler(async (req, res) => {
  const subscription = req.body;
  if (!subscription || !subscription.endpoint)
    return res.status(400).json({ error: 'Invalid subscription payload' });
  await User.findByIdAndUpdate(req.user.id, { pushSubscription: subscription });
  res.json({ message: 'Subscribed to push notifications' });
});

// POST /api/notifications/unsubscribe — forget the stored subscription.
export const unsubscribe = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user.id, { pushSubscription: null });
  res.json({ message: 'Unsubscribed' });
});

// GET /api/notifications — newest 50 for the current user (the bell's source).
export const list = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(50);
  res.json(notifications);
});

// POST /api/notifications/:id/read — flag a single notification read.
// Filter includes userId so a user can't mark someone else's notifications read.
export const markRead = asyncHandler(async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    { isRead: true },
    { new: true }
  );
  if (!n) return res.status(404).json({ error: 'Notification not found' });
  res.json(n);
});

// POST /api/notifications/read-all — single round trip instead of N markRead calls.
export const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { userId: req.user.id, isRead: false },
    { isRead: true }
  );
  res.json({ updated: result.modifiedCount });
});
