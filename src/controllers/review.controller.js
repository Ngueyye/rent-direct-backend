import mongoose from 'mongoose';
import Listing from '../models/listing.js';
import Tenancy from '../models/tenancy.model.js';
import Review from '../models/review.model.js';

const CRITERIA = ['property_condition', 'landlord_responsiveness', 'water_supply', 'power_supply', 'security', 'flood_safety'];
const bad = (res, code, message) => res.status(code).json({ status: 'error', message });

export const verifyTenancy = async (req, res) => {
  try {
    const { listing_id, proof_note } = req.body;
    if (!mongoose.isValidObjectId(listing_id)) return bad(res, 400, 'listing_id is required');
    if (!proof_note) return bad(res, 400, 'proof_note is required (for example a rent receipt number)');
    if (!(await Listing.exists({ _id: listing_id }))) return bad(res, 404, 'Listing not found');
    const tenancy = await Tenancy.create({ listing: listing_id, user: req.user?._id, proof_note });
    res.status(201).json({ status: 'success', data: { tenancy_id: tenancy._id, status: tenancy.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

// TEMPORARY: lock this to admins once login is merged
export const decideTenancy = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body;
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Tenancy not found');
    if (!['approve', 'reject'].includes(action)) return bad(res, 400, 'action must be approve or reject');
    const tenancy = await Tenancy.findByIdAndUpdate(id, { status: action === 'approve' ? 'approved' : 'rejected' }, { new: true });
    if (!tenancy) return bad(res, 404, 'Tenancy not found');
    res.status(200).json({ status: 'success', data: { tenancy_id: tenancy._id, status: tenancy.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const createReview = async (req, res) => {
  try {
    const { tenancy_id, listing_id, ratings, comment } = req.body;
    if (!mongoose.isValidObjectId(tenancy_id) || !mongoose.isValidObjectId(listing_id)) {
      return bad(res, 400, 'tenancy_id and listing_id are required');
    }
    for (const k of CRITERIA) {
      const v = ratings?.[k];
      if (typeof v !== 'number' || v < 1 || v > 5) return bad(res, 400, `${k} must be a number from 1 to 5`);
    }
    const tenancy = await Tenancy.findById(tenancy_id);
    if (!tenancy) return bad(res, 404, 'Tenancy not found');
    if (String(tenancy.listing) !== String(listing_id)) return bad(res, 400, 'Tenancy does not belong to this listing');
    if (tenancy.status !== 'approved') return bad(res, 403, 'Your tenancy has not been verified yet');

    const overall = Number((CRITERIA.reduce((sum, k) => sum + ratings[k], 0) / CRITERIA.length).toFixed(2));
    const review = await Review.create({
      listing: listing_id, tenancy: tenancy_id, reviewer: req.user?._id, ratings, comment, overall_score: overall,
    });
    res.status(201).json({
      status: 'success',
      data: { review_id: review._id, moderation_status: review.moderation_status, overall_score: overall },
    });
  } catch (err) {
    if (err.code === 11000) return bad(res, 409, 'This tenancy already has a review');
    bad(res, 500, err.message);
  }
};

// TEMPORARY: lock this to admins once login is merged
export const moderateReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body;
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Review not found');
    if (!['approve', 'reject'].includes(action)) return bad(res, 400, 'action must be approve or reject');
    const review = await Review.findByIdAndUpdate(id, { moderation_status: action === 'approve' ? 'approved' : 'rejected' }, { new: true });
    if (!review) return bad(res, 404, 'Review not found');
    res.status(200).json({ status: 'success', data: { review_id: review._id, moderation_status: review.moderation_status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const respondToReview = async (req, res) => {
  try {
    const { id } = req.params;
    const { text } = req.body;
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Review not found');
    if (!text) return bad(res, 400, 'text is required');
    const review = await Review.findById(id);
    if (!review) return bad(res, 404, 'Review not found');
    if (review.moderation_status !== 'approved') return bad(res, 409, 'You can only reply to a published review');
    if (review.landlord_response?.text) return bad(res, 409, 'This review already has a reply');
    review.landlord_response = { text, respondedAt: new Date() };
    await review.save();
    res.status(201).json({ status: 'success', data: { review_id: review._id, landlord_response: review.landlord_response } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const getListingReviews = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Listing not found');
    const reviews = await Review.find({ listing: id, moderation_status: 'approved' }).sort('-createdAt');
    const count = reviews.length;
    const averages = {};
    for (const k of CRITERIA) {
      averages[k] = count ? Number((reviews.reduce((s, r) => s + r.ratings[k], 0) / count).toFixed(2)) : null;
    }
    const average_overall = count ? Number((reviews.reduce((s, r) => s + r.overall_score, 0) / count).toFixed(2)) : null;
    res.status(200).json({
      status: 'success',
      data: {
        summary: { count, average_overall, averages },
        reviews: reviews.map((r) => ({
          review_id: r._id, ratings: r.ratings, overall_score: r.overall_score,
          comment: r.comment, landlord_response: r.landlord_response, created_at: r.createdAt,
        })),
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};