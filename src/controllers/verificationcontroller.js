import fs from 'fs';
import mongoose from 'mongoose';
import Verification from '../models/verification.model.js';
import { uploadAny } from '../utils/cloudinary.js';

const bufferOf = (f) => f.buffer ?? (f.path ? fs.readFileSync(f.path) : null);

const store = async (file, folder) => {
  const info = { name: file.originalname, size: file.size };
  try {
    const buf = bufferOf(file);
    if (!buf) return info;
    const r = await uploadAny(buf, folder, 'auto');
    return { ...info, url: r.secure_url, public_id: r.public_id };
  } catch (err) {
    console.error('Verification file upload failed:', err.message);
    return info;
  }
};

export const submitVerification = async (req, res) => {
  try {
    const govId = req.files?.gov_id?.[0];
    const proof = req.files?.ownership_proof?.[0];

    if (!govId || !proof) {
      return res.status(400).json({
        status: 'error',
        message: 'Both gov_id and ownership_proof files are required',
      });
    }

    const landlordId = req.user?._id ?? req.body?.landlord_id;
    const [gov_id, ownership_proof] = await Promise.all([
      store(govId, 'rentdirect/kyc'),
      store(proof, 'rentdirect/kyc'),
    ]);

    const record = await Verification.create({
      landlord: mongoose.isValidObjectId(landlordId) ? landlordId : undefined,
      gov_id,
      ownership_proof,
    });

    res.status(201).json({
      status: 'success',
      data: {
        verification_id: record._id,
        verification_status: record.status,
        gov_id: record.gov_id,
        ownership_proof: record.ownership_proof,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};


// == GET MY KYC STATUS ==
export const getMyVerificationStatus = async (req, res) => {
  try {
    const verification = await Verification.findOne({ landlord: req.user.id })
      .sort({ createdAt: -1 }); // Get the latest submission

    if (!verification) {
      return res.status(200).json({
        status: 'success',
        data: {
          has_submitted: false,
          verification_status: null,
          message: 'No verification has been submitted yet',
        },
      });
    }

    return res.status(200).json({
      status: 'success',
      data: {
        has_submitted: true,
        verification_id: verification._id,
        verification_status: verification.status, // pending | approved | rejected
        admin_note: verification.admin_note || null,
        submitted_at: verification.createdAt,
        reviewed_at: verification.reviewedAt || null,
        documents: {
          gov_id_url: verification.gov_id?.url || null,
          ownership_proof_url: verification.ownership_proof?.url || null,
        },
      },
    });
  } catch (error) {
    console.error('getMyVerificationStatus error:', error);
    return res.status(500).json({
      status: 'error',
      message: 'Server error while fetching verification status',
    });
  }
};