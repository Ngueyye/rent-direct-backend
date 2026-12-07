import nodemailer from "nodemailer";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js"; // adjust path if needed

// Create transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS, // App Password
  },
});

// Generate 6-digit OTP
function generateOTP() {
  return crypto.randomInt(100000, 999999).toString();
}

// SEND EMAIL OTP 
export const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        status: "error",
        message: "Email is required",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        status: "error",
        message: "Please enter a valid email address",
      });
    }

    const otp = generateOTP();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Find or create user
    let user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      user = await User.create({
        email: email.toLowerCase(),
        otp,
        otpExpiry,
      });
    } else {
      user.otp = otp;
      user.otpExpiry = otpExpiry;
      await user.save();
    }

    // Send email
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: email,
      subject: "Your RentDirect Verification Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto;">
          <h2>RentDirect Verification</h2>
          <p>Your verification code is:</p>
          <h1 style="letter-spacing: 8px; color: #2563eb;">${otp}</h1>
          <p>This code will expire in 10 minutes.</p>
          <p>If you did not request this code, please ignore this email.</p>
        </div>
      `,
    });

    return res.status(200).json({
      status: "success",
      message: "Verification code sent to your email",
      data: {
        email: email.toLowerCase(),
        expiresInSeconds: 600,
      },
    });
  } catch (error) {
    console.error("sendOTP error:", error);
    return res.status(500).json({
      status: "error",
      message: "Failed to send verification email",
    });
  }
};

// VERIFY EMAIL OTP
export const verifyOTP = async (req, res) => {
  try {
    const { email, code, name, role } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        status: "error",
        message: "Email and code are required",
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({
        status: "error",
        message: "User not found. Please request a new code.",
      });
    }

    if (!user.otp || user.otp !== code) {
      return res.status(400).json({
        status: "error",
        message: "Invalid verification code",
      });
    }

    if (user.otpExpiry < new Date()) {
      return res.status(400).json({
        status: "error",
        message: "Verification code has expired. Please request a new one.",
      });
    }

    // Mark as verified
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;

    if (name) user.name = name;
    if (role) user.role = role;

    await user.save();

    // Generate JWT
    const token = jwt.sign(
      { userId: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      status: "success",
      message: "Email verified successfully",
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
    console.error("verifyOTP error:", error);
    return res.status(500).json({
      status: "error",
      message: "Server error while verifying OTP",
    });
  }
};