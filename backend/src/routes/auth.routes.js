/**
 * Auth routes — register / login / logout / refresh / me.
 * The /me endpoint is the only one that needs the auth middleware; the rest
 * are how a user gets a token in the first place.
 */
import express from 'express';
import * as authController from '../controllers/authController.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.post('/refresh-token', authController.refreshToken);
router.get('/me', auth, authController.me);

export default router;
