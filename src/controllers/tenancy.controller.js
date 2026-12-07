import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import Tenancy from '../models/tenancy.model.js';
import Listing from '../models/listing.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });

export const submitTenancyProof = async (req, res) => {
  try {
    const { listing_id, method, landlord_name, proof_note } = req.body ?? {};
    if (!mongoose.isValidObjectId(listing_id)) return bad(res, 400, 'listing_id is required');
    if (!req.files?.length) return bad(res, 400, 'Upload a proof document (field name: images)');

    const listing = await Listing.findById(listing_id);
    if (!listing) return bad(res, 404, 'Listing not found');

    const already = await Tenancy.findOne({ listing: listing._id, user: req.user.id, status: 'pending' });
    if (already) return bad(res, 409, 'You already have a pending proof for this listing');

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    const proof_images = [];
    for (const f of req.files) {
      const r = await cloudinary.uploader.upload(
        `data:${f.mimetype};base64,${f.buffer.toString('base64')}`,
        { folder: 'rentdirect/tenancy-proofs' }
      );
      proof_images.push({ url: r.secure_url, public_id: r.public_id });
    }

    const tenancy = await Tenancy.create({
      listing: listing._id,
      user: req.user.id,
      method: method || 'rent_receipt',
      landlord_name,
      proof_note: proof_note || method || 'Past tenancy proof',
      proof_images,
    });

    res.status(201).json({
      status: 'success',
      data: { tenancy_id: tenancy._id, status: tenancy.status, proof_images: tenancy.proof_images },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const getMyTenancies = async (req, res) => {
  try {
    const rows = await Tenancy.find({ user: req.user.id }).sort({ createdAt: -1 }).populate('listing', 'title');
    res.status(200).json({
      status: 'success',
      data: rows.map((t) => ({
        tenancy_id: t._id,
        listing: t.listing,
        method: t.method,
        status: t.status,
        rejection_reason: t.rejection_reason,
        proof_images: t.proof_images,
        created_at: t.createdAt,
      })),
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const getTenancyQueue = async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    if (!['pending', 'approved', 'rejected'].includes(status)) return bad(res, 400, 'Invalid status');
    const rows = await Tenancy.find({ status })
      .sort({ createdAt: -1 })
      .populate('listing', 'title')
      .populate('user', 'name email');
    res.status(200).json({ status: 'success', data: rows });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const reviewTenancy = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body ?? {};
    const status = { approve: 'approved', reject: 'rejected' }[action];
    if (!status) return bad(res, 400, 'action must be approve or reject');
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Tenancy not found');
    const t = await Tenancy.findByIdAndUpdate(
      id,
      { status, rejection_reason: action === 'reject' ? reason : undefined },
      { new: true }
    );
    if (!t) return bad(res, 404, 'Tenancy not found');
    res.status(200).json({ status: 'success', data: { tenancy_id: t._id, status: t.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};