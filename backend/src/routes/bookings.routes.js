/**
 * Booking routes.
 * `router.use(auth)` gates the whole module — there are no public booking
 * endpoints.
 *
 * Order is deliberate: photographer-specific routes are declared BEFORE the
 * generic /:id pattern so '/photographer/pending' isn't misinterpreted as
 * an :id.
 */
import express from 'express';
import * as bookingCtrl from '../controllers/bookingController.js';
import { auth, requirePhotographer, requireClient } from '../middleware/auth.js';

const router = express.Router();

router.use(auth);

// Photographer-only routes first (more specific paths before generic ones).
router.get('/photographer/pending', requirePhotographer, bookingCtrl.getPendingBookings);
router.post('/:id/approve', requirePhotographer, bookingCtrl.approveBooking);
router.post('/:id/reject', requirePhotographer, bookingCtrl.rejectBooking);

// Generic booking CRUD.
router.post('/', requireClient, bookingCtrl.createBooking);
router.get('/', bookingCtrl.getMyBookings);
router.get('/:id', bookingCtrl.getBookingById);
router.put('/:id', requireClient, bookingCtrl.updateBooking);
router.delete('/:id', bookingCtrl.cancelBooking); // either participant

export default router;
