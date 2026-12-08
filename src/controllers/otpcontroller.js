import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/user.js';
import { sendOtpEmail } from '../utils/email.js';

function generateOTP() {
  return crypto.randomInt(100000, 999999).toString();
}

export const sendOTP = async (req, res) => {
  try {
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : '';

    if (!email) {
      return res.status(400).json({
        status: 'error',
        message: 'Email is required',
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please enter a valid email address',
      });
    }

    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        email,
        otp,
        otpExpiry,
      });
    } else {
      user.otp = otp;
      user.otpExpiry = otpExpiry;
      await user.save();
    }

    const delivery = await sendOtpEmail(email, otp);

    return res.status(200).json({
      status: 'success',
      message: 'Verification code sent to your email',
      data: {
        email,
        provider: delivery.provider,
        expiresInSeconds: 600,
      },
    });
  } catch (error) {
    console.error('sendOTP error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Failed to send verification email',
    });
  }
};

export const verifyOTP = async (req, res) => {
  try {
    const email = req.body?.email ? String(req.body.email).trim().toLowerCase() : '';
    const code = req.body?.code ? String(req.body.code).trim() : '';
    const { name, role } = req.body || {};

    if (!email || !code) {
      return res.status(400).json({
        status: 'error',
        message: 'Email and code are required',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found. Please request a new code.',
      });
    }

    if (!user.otp || user.otp !== code) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid verification code',
      });
    }

    if (user.otpExpiry < new Date()) {
      return res.status(400).json({
        status: 'error',
        message: 'Verification code has expired. Please request a new one.',
      });
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;

    if (name) user.name = name;
    if (role) user.role = role;

    await user.save();

    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.status(200).json({
      status: 'success',
      message: 'Email verified successfully',
      data: {
        token,
        user: {
          _id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
          isVerified: user.isVerified,
        },
      },
    });
  } catch (error) {
    console.error('verifyOTP error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Server error while verifying OTP',
    });
  }
};