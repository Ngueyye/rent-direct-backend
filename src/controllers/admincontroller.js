import mongoose from 'mongoose';
import Verification from '../models/verification.model.js';
import Listing from '../models/listing.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });
const VERIFICATION_STATUSES = ['pending', 'approved', 'rejected'];

export const listVerifications = async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    if (!VERIFICATION_STATUSES.includes(status)) {
      return bad(res, 400, 'status must be pending, approved or rejected');
    }
    const items = await Verification.find({ status }).sort('createdAt');
    res.status(200).json({ status: 'success', data: items });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const decideVerification = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, note } = req.body ?? {};
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Verification not found');
    if (!['approve', 'reject'].includes(action)) return bad(res, 400, 'action must be approve or reject');
    const record = await Verification.findById(id);
    if (!record) return bad(res, 404, 'Verification not found');
    if (record.status !== 'pending') return bad(res, 409, 'This request was already decided');
    record.status = action === 'approve' ? 'approved' : 'rejected';
    record.admin_note = typeof note === 'string' ? note.slice(0, 500) : undefined;
    record.reviewedAt = new Date();
    await record.save();
    res.status(200).json({ status: 'success', data: { verification_id: record._id, status: record.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const decideListing = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body ?? {};
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Listing not found');
    if (!['approve', 'suspend'].includes(action)) return bad(res, 400, 'action must be approve or suspend');
    const listing = await Listing.findById(id);
    if (!listing) return bad(res, 404, 'Listing not found');

    if (action === 'approve') {
      if (!['pending_moderation', 'suspended'].includes(listing.status)) {
        return bad(res, 409, `Cannot approve a listing that is ${listing.status}`);
      }
      listing.status = 'active';
    } else {
      if (listing.status === 'suspended') return bad(res, 409, 'Listing is already suspended');
      listing.status = 'suspended';
    }
    await listing.save();
    res.status(200).json({ status: 'success', data: { listing_id: listing._id, status: listing.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};


// = GET MY KYC STATUS =
export const getMyVerificationStatus = async (req, res) => {
  try {
    const Verification = mongoose.models.Verification || 
                         (await import('../models/verification.model.js')).default;

    const verification = await Verification.findOne({ landlord: req.user.id })
      .sort({ createdAt: -1 }); // Get the latest one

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