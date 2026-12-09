import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Otp from '../src/models/otp.js';
import User from '../src/models/user.js';
import { sendOTP, verifyOTP } from '../src/controllers/otpcontroller.js';

const hashOtp = (otp) =>
  crypto.createHash('sha256').update(String(otp)).digest('hex');

const mockRes = () => {
  const res = {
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
  };
  return res;
};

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

  it('sendOTP rejects invalid email addresses with 400', async () => {
    const req = { body: { email: 'not-an-email' } };
    const res = mockRes();

    await sendOTP(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.status, 'fail');
  });

  it('sendOTP invalidates prior codes, stores hashed OTP, and returns 200', async () => {
    let invalidatedFilter = null;
    let createdDoc = null;

    Otp.updateMany = async (filter) => {
      invalidatedFilter = filter;
      return { modifiedCount: 1 };
    };
    Otp.create = async (doc) => {
      createdDoc = doc;
      return doc;
    };

    const req = { body: { email: 'Landlord@Example.com' } };
    const res = mockRes();

    await sendOTP(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.status, 'success');
    assert.equal(res.body.provider, 'console');
    assert.deepEqual(invalidatedFilter, {
      email: 'landlord@example.com',
      used: false,
    });
    assert.equal(createdDoc.email, 'landlord@example.com');
    assert.equal(createdDoc.used, false);
    assert.equal(createdDoc.otpHash.length, 64);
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
    assert.equal(capturedUpdate.update.$set.isVerified, true);
    assert.equal(capturedUpdate.update.$setOnInsert.role, 'landlord');
    assert.equal(res.body.data.user.role, 'landlord');
    assert.equal(res.body.data.user.name, 'Jido Jr');
  });

  it('verifyOTP blocks disallowed roles (e.g. admin) and falls back to tenant', async () => {
    const rawCode = '123456';
    let insertedRole = null;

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

    User.findOneAndUpdate = async (filter, update) => {
      insertedRole = update.$setOnInsert.role;
      return {
        _id: '6b17ea1fa5fa63709393a600',
        email: filter.email,
        role: insertedRole,
        isVerified: true,
      };
    };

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
    assert.equal(insertedRole, 'tenant');
    assert.equal(decoded.role, 'tenant');
  });

  it('verifyOTP increments attempts and returns 400 on wrong code', async () => {
    let attemptsCount = 0;

    Otp.findOne = () => ({
      sort: async () => ({
        email: 'user@example.com',
        otpHash: hashOtp('111111'),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        get attempts() {
          return attemptsCount;
        },
        set attempts(val) {
          attemptsCount = val;
        },
        used: false,
        async save() {},
      }),
    });

    const req = {
      body: {
        email: 'user@example.com',
        code: '999999',
      },
    };
    const res = mockRes();

    await verifyOTP(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(attemptsCount, 1);
    assert.equal(res.body.message, 'Invalid verification code.');
  });
});