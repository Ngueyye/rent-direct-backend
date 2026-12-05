import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Otp from '../models/otp.js';
import User from '../models/user.js';
import { ROLES } from '../utils/constants.js';
import { sendSms } from '../utils/sms.js'; 

// async function sendSms(phone, code) {
//   if (process.env.NODE_ENV !== 'production') {
//     console.log(`[DEV SMS OTP] To: ${phone} | Code: ${code}`);
//   } else {
//     console.log(`[SMS OTP] Dispatched verification code to ${phone}`);
//   }
// }

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export async function sendOtp(req, res) {
  try {
    const { phone } = req.body;

    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({
        status: 'error',
        message: 'Phone number is required',
      });
    }

    const cleanPhone = phone.trim();
    const now = new Date();

    // Refuse a new code if one was created less than 30 seconds ago
    const recentOtp = await Otp.findOne({ phone: cleanPhone }).sort({ createdAt: -1 });
    if (recentOtp && recentOtp.createdAt) {
      const secondsSinceLast = (now.getTime() - new Date(recentOtp.createdAt).getTime()) / 1000;
      if (secondsSinceLast < 30) {
        return res.status(400).json({
          status: 'error',
          message: 'Please wait at least 30 seconds before requesting another OTP',
        });
      }
    }

    // Delete old codes for this phone
    await Otp.deleteMany({ phone: cleanPhone });

    const code = String(crypto.randomInt(100000, 1000000));
    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000); // 10 minutes

    await Otp.create({
      phone: cleanPhone,
      code,
      attempts: 0,
      expiresAt,
    });

    // Inside sendOtp after creating/saving the OTP record:
    await sendSms(
      phone,
      `Your RentDirect verification code is ${code}. It expires in 10 minutes.`
    );

    await sendSms(cleanPhone, code);

    return res.status(200).json({
      status: 'success',
      data: {
        message: 'OTP sent successfully',
        expiresInSeconds: 600,
      },
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: err.message || 'Failed to send OTP',
    });
  }
}

export async function verifyOtp(req, res) {
  try {
    const { phone, code, name, role } = req.body;

    if (!phone || !code) {
      return res.status(400).json({
        status: 'error',
        message: 'Phone and code are required',
      });
    }

    const cleanPhone = String(phone).trim();
    const cleanCode = String(code).trim();
    const now = new Date();

    const otpDoc = await Otp.findOne({ phone: cleanPhone }).sort({ createdAt: -1 });

    // No code or expired -> 400
    if (!otpDoc || otpDoc.expiresAt <= now) {
      if (otpDoc) {
        await Otp.deleteOne({ _id: otpDoc._id });
      }
      return res.status(400).json({
        status: 'error',
        message: 'OTP is invalid or has expired',
      });
    }

    // Wrong code -> increment attempts (delete after 5 attempts) and return 400
    if (otpDoc.code !== cleanCode) {
      const nextAttempts = otpDoc.attempts + 1;
      if (nextAttempts >= 5) {
        await Otp.deleteOne({ _id: otpDoc._id });
        return res.status(400).json({
          status: 'error',
          message: 'Too many invalid attempts. Please request a new OTP.',
        });
      }

      otpDoc.attempts = nextAttempts;
      await otpDoc.save();

      return res.status(400).json({
        status: 'error',
        message: 'Invalid OTP code',
      });
    }

    // Right code -> delete OTP
    await Otp.deleteOne({ _id: otpDoc._id });

    // Public sign-up/login can only assign tenant or landlord (never admin)
    if (role && ![ROLES.TENANT, ROLES.LANDLORD].includes(role)) {
      return res.status(400).json({
        status: 'error',
        message: 'Role must be either tenant or landlord',
      });
    }

    let user = await User.findOne({ phone: cleanPhone });

    if (!user) {
      user = await User.create({
        phone: cleanPhone,
        name: name ? String(name).trim() : undefined,
        role: role || ROLES.TENANT,
        isVerified: true,
      });
    } else {
      if (name && !user.name) {
        user.name = String(name).trim();
      }
      user.isVerified = true;
      await user.save();
    }

    const token = signToken(user);

    return res.status(200).json({
      status: 'success',
      data: {
        token,
        user,
      },
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: err.message || 'Failed to verify OTP',
    });
  }
}