/**
 * Package routes.
 * GET endpoints are public so unauthenticated visitors can browse offerings.
 * Mutations require auth + photographer role; ownership is enforced inside
 * the controller (so we still get a clear 403 instead of a silent no-op).
 */
import express from 'express';
import * as pkgCtrl from '../controllers/packageController.js';
import { auth, requirePhotographer } from '../middleware/auth.js';

const router = express.Router();

router.get('/', pkgCtrl.getAllPackages);
router.get('/:id', pkgCtrl.getPackageById);
router.post('/', auth, requirePhotographer, pkgCtrl.createPackage);
router.put('/:id', auth, requirePhotographer, pkgCtrl.updatePackage);
router.delete('/:id', auth, requirePhotographer, pkgCtrl.deletePackage);

export default router;
