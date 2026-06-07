/**
 * Notification service — the single entry point controllers use to inform a
 * user of an event.
 *
 * Does two independent things:
 *   1. ALWAYS writes a row to the Notification collection. This is the
 *      source of truth — the in-app bell reads from it.
 *   2. BEST-EFFORT attempts a Web Push delivery via VAPID. If VAPID isn't
 *      configured or the user hasn't subscribed, this silently no-ops.
 *
 * Push failures are logged but never thrown — the caller (a controller
 * mid-transaction) shouldn't fail just because the user's browser is offline.
 */
import webpush from 'web-push';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

let vapidConfigured = false;

// Lazy VAPID setup — runs once on the first push attempt. Returns false if
// any required env var is missing so the caller skips the push attempt.
const ensureVapid = () => {
  if (vapidConfigured) return true;
  const { VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env;
  if (!VAPID_SUBJECT || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return false;
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  vapidConfigured = true;
  return true;
};

export const sendNotification = async (userId, payload) => {
  // 1. Durable record — what the in-app bell will display.
  await Notification.create({
    userId,
    type: payload.type || 'info',
    title: payload.title,
    message: payload.message,
    data: payload.data || {},
  });

  // 2. Try push delivery if it's set up and the user has subscribed.
  if (!ensureVapid()) return;

  try {
    const user = await User.findById(userId).select('+pushSubscription');
    if (!user?.pushSubscription) return;
    await webpush.sendNotification(
      user.pushSubscription,
      JSON.stringify({
        title: payload.title,
        body: payload.message,
        data: payload.data || {},
      })
    );
  } catch (err) {
    // Don't let push errors break the calling controller's transaction.
    if (process.env.NODE_ENV !== 'test') {
      console.error('Push notification failed:', err.message);
    }
  }
};
