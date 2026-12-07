import express from 'express';
import { sendOTP, verifyOTP } from '../controllers/otpcontroller.js';
import { sendOtpLimiter } from '../middleware/rateLimiter.js';

const router = express.Router();

router.post('/send-otp', sendOtpLimiter, sendOTP);
router.post('/verify-otp', verifyOTP);

export default router;