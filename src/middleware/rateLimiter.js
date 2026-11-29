import rateLimit from 'express-rate-limit';

export const sendOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return res.status(429).json({
      status: 'error',
      message: 'Too many OTP requests. Please try again after 15 minutes.',
    });
  },
});