import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Otp from '../models/otp.js'; // adjust filename if yours is otp.js
import User from '../models/user.js';     // adjust filename if yours is user.model.js
import { sendOtpEmail } from '../utils/email.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

export const sendOtp = async (req, res) => {
  try {
    const rawEmail = req.body?.email;
    const email = rawEmail ? String(rawEmail).trim().toLowerCase() : '';

    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid email address.',
      });
    }

    const otpCode = String(crypto.randomInt(100000, 999999));
    const otpHash = hashOtp(otpCode);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await Otp.deleteMany({ email });
    await Otp.create({ email, otpHash, expiresAt });

    const delivery = await sendOtpEmail(email, otpCode);

    return res.status(200).json({
      status: 'success',
      data: {
        message: 'Verification code sent to email.',
        email,
        provider: delivery.provider,
        expiresInSeconds: 300,
      },
    });
  } catch (error) {
    console.error('sendOtp error:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to send verification code.',
    });
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : '';
    const otp = req.body?.otp ? String(req.body.otp).trim() : '';

    if (!email || !otp) {
      return res.status(400).json({
        status: 'error',
        message: 'Email and OTP code are required.',
      });
    }

    const record = await Otp.findOne({ email });
    if (!record || record.expiresAt < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'OTP has expired or was not requested.',
      });
    }

    if (record.attempts >= 5) {
      await Otp.deleteOne({ _id: record._id });
      return res.status(429).json({
        status: 'error',
        message: 'Too many invalid attempts. Please request a new code.',
      });
    }

    if (hashOtp(otp) !== record.otpHash) {
      record.attempts += 1;
      await record.save();
      return res.status(400).json({
        status: 'error',
        message: 'Invalid verification code.',
      });
    }

    await Otp.deleteOne({ _id: record._id });

    let user = await User.findOne({ email });
    let isNewUser = false;
    if (!user) {
      user = await User.create({ email, isVerified: true });
      isNewUser = true;
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      status: 'success',
      data: {
        token,
        isNewUser,
        user,
      },
    });
  } catch (error) {
    console.error('verifyOtp error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to verify OTP.',
    });
  }
};