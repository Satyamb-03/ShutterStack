/**
 * Notification routes.
 * All auth-gated — no anonymous notification access.
 * /read-all is declared before /:id/read so the literal path wins over the
 * dynamic parameter.
 */
import express from 'express';
import * as notifCtrl from '../controllers/notificationController.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

router.use(auth);

router.post('/subscribe', notifCtrl.subscribe);
router.post('/unsubscribe', notifCtrl.unsubscribe);
router.get('/', notifCtrl.list);
router.post('/read-all', notifCtrl.markAllRead);
router.post('/:id/read', notifCtrl.markRead);

export default router;
