import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Otp from '../models/otp.js';
import User from '../models/user.js';
import { sendOtpEmail } from '../utils/email.js';

const OTP_EXPIRY_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;

const generateOtpCode = () => String(crypto.randomInt(100000, 1000000));

const hashOtp = (otp) =>
  crypto.createHash('sha256').update(String(otp)).digest('hex');

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      role: user.role,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );

export const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide a valid email address.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const otpCode = generateOtpCode();
    const otpHash = hashOtp(otpCode);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    // Invalidate any previous unused OTPs for this email
    await Otp.updateMany(
      { email: cleanEmail, used: false },
      { $set: { used: true } }
    );

    await Otp.create({
      email: cleanEmail,
      otpHash,
      expiresAt,
      attempts: 0,
      used: false,
    });

    const delivery = await sendOtpEmail(cleanEmail, otpCode);

    return res.status(200).json({
      status: 'success',
      message: delivery.delivered
        ? 'Verification code sent to your email.'
        : 'Verification code generated (console mode).',
      provider: delivery.provider,
      expiresInMinutes: OTP_EXPIRY_MINUTES,
    });
  } catch (error) {
    console.error('sendOTP error:', error);
    return res.status(500).json({
      status: 'error',
      message: error.message || 'Failed to send verification code.',
    });
  }
};

export const verifyOTP = async (req, res) => {
  try {
    const { email, code, name, fullName, role } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        status: 'fail',
        message: 'Email and verification code are required.',
      });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const cleanCode = String(code).trim();
    const cleanName = String(name || fullName || '').trim();
    const requestedRole = String(role || '').trim().toLowerCase();
    const allowedRoles = ['tenant', 'landlord'];
    const safeRole = allowedRoles.includes(requestedRole) ? requestedRole : 'tenant';

    const otpRecord = await Otp.findOne({
      email: cleanEmail,
      used: false,
    }).sort({ createdAt: -1 });

    if (!otpRecord) {
      return res.status(400).json({
        status: 'fail',
        message: 'No active verification code found. Please request a new one.',
      });
    }

    if (otpRecord.expiresAt < new Date()) {
      otpRecord.used = true;
      await otpRecord.save();
      return res.status(400).json({
        status: 'fail',
        message: 'Verification code has expired. Please request a new one.',
      });
    }

    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      otpRecord.used = true;
      await otpRecord.save();
      return res.status(429).json({
        status: 'fail',
        message: 'Too many invalid attempts. Please request a new code.',
      });
    }

    const incomingHash = hashOtp(cleanCode);
    if (incomingHash !== otpRecord.otpHash) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid verification code.',
      });
    }

    otpRecord.used = true;
    await otpRecord.save();

    const setFields = { isVerified: true };
    if (cleanName) {
      setFields.name = cleanName;
    }

    const user = await User.findOneAndUpdate(
      { email: cleanEmail },
      {
        $set: setFields,
        $setOnInsert: {
          email: cleanEmail,
          role: safeRole,
        },
      },
      { returnDocument: 'after', upsert: true, runValidators: false }
    );

    const token = signToken(user);

    return res.status(200).json({
      status: 'success',
      message: 'Email verified successfully.',
      token,
      data: {
        user,
      },
    });
  } catch (error) {
    console.error('verifyOTP error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to verify code.',
    });
  }
};