import Review from '../models/review.model.js';
import Tenancy from '../models/tenancy.model.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });

export const listReviews = async (req, res) => {
  try {
    const status = req.query.status || 'pending_review';
    if (!['pending_review', 'approved', 'rejected'].includes(status)) {
      return bad(res, 400, 'status must be pending_review, approved or rejected');
    }
    const items = await Review.find({ moderation_status: status }).sort('createdAt').lean();
    res.status(200).json({
      status: 'success',
      data: items.map((r) => ({
        review_id: r._id,
        listing_id: r.listing,
        tenancy_id: r.tenancy,
        ratings: r.ratings,
        overall_score: r.overall_score,
        comment: r.comment,
        moderation_status: r.moderation_status,
        created_at: r.createdAt,
      })),
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const listTenancies = async (req, res) => {
  try {
    const status = req.query.status || 'pending';
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      return bad(res, 400, 'status must be pending, approved or rejected');
    }
    const items = await Tenancy.find({ status }).sort('createdAt').lean();
    res.status(200).json({
      status: 'success',
      data: items.map((t) => ({
        tenancy_id: t._id,
        listing_id: t.listing,
        proof_note: t.proof_note,
        status: t.status,
        created_at: t.createdAt,
      })),
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};