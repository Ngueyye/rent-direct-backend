import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Otp from '../src/models/otp.js';
import User from '../src/models/user.js';
import { sendOTP, verifyOTP } from '../src/controllers/otpcontroller.js';

const hashOtp = (otp) =>
  crypto.createHash('sha256').update(String(otp)).digest('hex');

const mockRes = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  },
});

describe('OTP Controller - sendOTP & verifyOTP', () => {
  const originals = {
    otpUpdateMany: Otp.updateMany,
    otpCreate: Otp.create,
    otpFindOne: Otp.findOne,
    userFindOneAndUpdate: User.findOneAndUpdate,
    jwtSecret: process.env.JWT_SECRET,
    otpProvider: process.env.OTP_PROVIDER,
  };

  beforeEach(() => {
    process.env.JWT_SECRET = 'test-jwt-secret-key';
    process.env.OTP_PROVIDER = 'console';
  });

  afterEach(() => {
    Otp.updateMany = originals.otpUpdateMany;
    Otp.create = originals.otpCreate;
    Otp.findOne = originals.otpFindOne;
    User.findOneAndUpdate = originals.userFindOneAndUpdate;
    process.env.JWT_SECRET = originals.jwtSecret;
    process.env.OTP_PROVIDER = originals.otpProvider;
  });

  it('verifyOTP creates a new landlord with name and embeds role in JWT token', async () => {
    const rawCode = '845893';
    let savedOtp = false;
    let capturedUpdate = null;

    Otp.findOne = () => ({
      sort: async () => ({
        email: 'newlandlord@example.com',
        otpHash: hashOtp(rawCode),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        attempts: 0,
        used: false,
        async save() {
          savedOtp = true;
        },
      }),
    });

    User.findOneAndUpdate = async (filter, update) => {
      capturedUpdate = { filter, update };
      return {
        _id: '6b17ea1fa5fa63709393a5ff',
        email: filter.email,
        name: update.$set.name,
        role: update.$setOnInsert.role,
        isVerified: update.$set.isVerified,
      };
    };

    const req = {
      body: {
        email: 'newlandlord@example.com',
        code: rawCode,
        name: 'Jido Jr',
        role: 'landlord',
      },
    };
    const res = mockRes();

    await verifyOTP(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(savedOtp, true);
    assert.ok(res.body.token);

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    assert.equal(decoded.id, '6b17ea1fa5fa63709393a5ff');
    assert.equal(decoded.role, 'landlord');
    assert.equal(capturedUpdate.update.$set.name, 'Jido Jr');
    assert.equal(capturedUpdate.update.$setOnInsert.role, 'landlord');
  });

  it('verifyOTP blocks disallowed roles (e.g. admin) and falls back to tenant', async () => {
    const rawCode = '123456';

    Otp.findOne = () => ({
      sort: async () => ({
        email: 'attacker@example.com',
        otpHash: hashOtp(rawCode),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        attempts: 0,
        used: false,
        async save() {},
      }),
    });

    User.findOneAndUpdate = async (filter, update) => ({
      _id: '6b17ea1fa5fa63709393a600',
      email: filter.email,
      role: update.$setOnInsert.role,
      isVerified: true,
    });

    const req = {
      body: {
        email: 'attacker@example.com',
        code: rawCode,
        name: 'Test User',
        role: 'admin',
      },
    };
    const res = mockRes();

    await verifyOTP(req, res);

    const decoded = jwt.verify(res.body.token, process.env.JWT_SECRET);
    assert.equal(res.statusCode, 200);
    assert.equal(decoded.role, 'tenant');
  });
});