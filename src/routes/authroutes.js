import express from 'express';
import { sendOtp, verifyOtp } from '../controllers/otpcontroller.js';
import { sendOtpLimiter } from '../middleware/ratelimiter.js';

const router = express.Router();

router.post('/send-otp', sendOtpLimiter, sendOtp);
router.post('/verify-otp', verifyOtp);

export default router;