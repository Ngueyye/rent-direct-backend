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
    const items = await Verification.find({ status }).sort('createdAt').lean();
    res.status(200).json({
      status: 'success',
      data: items.map((v) => ({
        ...v,
        verification_id: v._id,
        landlord_id: v.landlord ?? null,
        gov_id_url: v.gov_id?.url ?? null,
        ownership_proof_url: v.ownership_proof?.url ?? null,
      })),
    });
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