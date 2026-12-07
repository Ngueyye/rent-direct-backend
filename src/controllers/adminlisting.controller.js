import mongoose from 'mongoose';
import Listing, { LISTING_STATUSES } from '../models/listing.js';
import { notifyUser } from '../utils/notify.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });
const total = (items) => items.reduce((sum, i) => sum + i.amount_ngn, 0);

const safeNotify = async (userId, message) => {
  try {
    if (userId) await notifyUser(userId, message);
  } catch (e) {}
};

// Admin queue: each listing comes with the landlord and their ID documents
export const getAdminQueue = async (req, res) => {
  try {
    const status = req.query.status || 'pending_moderation';
    if (!LISTING_STATUSES.includes(status)) return bad(res, 400, 'Invalid status');

    const listings = await Listing.find({ status })
      .sort({ createdAt: -1 })
      .populate('landlord', 'name email phone isVerified');

    const Verification = mongoose.models.Verification;
    const byLandlord = {};
    if (Verification) {
      const ids = listings.map((l) => l.landlord?._id).filter(Boolean);
      const rows = await Verification.find({ landlord: { $in: ids } }).sort({ createdAt: -1 });
      rows.forEach((v) => {
        const k = String(v.landlord);
        if (!byLandlord[k]) byLandlord[k] = v;
      });
    }

    res.status(200).json({
      status: 'success',
      data: listings.map((l) => {
        const v = l.landlord ? byLandlord[String(l.landlord._id)] : null;
        return {
          listing_id: l._id,
          title: l.title,
          property_type: l.property_type,
          neighbourhood_id: l.neighbourhood_id,
          address_text: l.address_text,
          total_move_in_cost_ngn: total(l.cost_items),
          status: l.status,
          location: l.location,
          images: l.images,
          landlord: l.landlord,
          verification: v
            ? {
                verification_id: v._id,
                status: v.status,
                gov_id_url: v.gov_id?.url ?? null,
                ownership_proof_url: v.ownership_proof?.url ?? null,
              }
            : null,
          created_at: l.createdAt,
        };
      }),
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

// One decision for everything: listing + verification + landlord
export const reviewListingTogether = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, reason } = req.body ?? {};
    const newStatus = { approve: 'active', reject: 'suspended' }[action];
    if (!newStatus) return bad(res, 400, 'action must be approve or reject');
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Listing not found');

    const listing = await Listing.findById(id);
    if (!listing) return bad(res, 404, 'Listing not found');
    if (!['pending_moderation', 'suspended'].includes(listing.status)) {
      return bad(res, 409, 'Only pending or suspended listings can be reviewed');
    }

    listing.status = newStatus;
    await listing.save();

    const approved = action === 'approve';
    let verification = null;

    const Verification = mongoose.models.Verification;
    if (Verification && listing.landlord) {
      verification = await Verification.findOneAndUpdate(
        { landlord: listing.landlord },
        {
          status: approved ? 'approved' : 'rejected',
          admin_note: approved ? undefined : reason,
          reviewedAt: new Date(),
        },
        { new: true, sort: { createdAt: -1 } }
      );
    }

    const User = mongoose.models.User;
    if (User && listing.landlord) {
      await User.findByIdAndUpdate(listing.landlord, { isVerified: approved });
    }

    await safeNotify(
      listing.landlord,
      approved
        ? `Your listing "${listing.title}" has been approved and is now live.`
        : `Your listing "${listing.title}" was rejected.${reason ? ' Reason: ' + reason : ''}`
    );

    res.status(200).json({
      status: 'success',
      data: {
        listing_id: listing._id,
        status: listing.status,
        verification_status: verification?.status ?? null,
        landlord_verified: approved,
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};