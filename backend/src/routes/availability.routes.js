/**
 * Availability routes.
 * GET is public (clients filter by photographerId before booking).
 * Create + delete are photographer-only.
 */
import express from 'express';
import * as availCtrl from '../controllers/availabilityController.js';
import { auth, requirePhotographer } from '../middleware/auth.js';

const router = express.Router();

router.get('/', availCtrl.getAvailability);
router.post('/', auth, requirePhotographer, availCtrl.createAvailability);
router.delete('/:id', auth, requirePhotographer, availCtrl.deleteAvailability);

export default router;
