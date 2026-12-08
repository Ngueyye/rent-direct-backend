import rateLimit from 'express-rate-limit';

export const sendOtpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 30, // 30 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res.status(429).json({
      status: 'error',
      message: 'Too many OTP requests. Please try again after 5 minutes.',
    });
  },
});