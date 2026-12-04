import mongoose from 'mongoose';
import Viewing from '../models/viewing.models.js';
import Feedback from '../models/feedback.model.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });

export const submitFeedback = async (req, res) => {
  try {
    const { id } = req.params;
    const { attended, listing_accuracy, comment } = req.body ?? {};
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Booking not found');
    if (typeof attended !== 'boolean') return bad(res, 400, 'attended must be true or false');
    if (attended && (typeof listing_accuracy !== 'number' || listing_accuracy < 1 || listing_accuracy > 5)) {
      return bad(res, 400, 'listing_accuracy must be a number from 1 to 5');
    }
    const booking = await Viewing.findById(id);
    if (!booking) return bad(res, 404, 'Booking not found');
    if (!['confirmed', 'completed'].includes(booking.status)) {
      return bad(res, 409, 'Feedback is only allowed for a confirmed viewing');
    }
    const feedback = await Feedback.create({
      booking: id,
      user: req.user?._id,
      attended,
      listing_accuracy: attended ? listing_accuracy : undefined,
      comment,
    });
    if (attended) await Viewing.findByIdAndUpdate(id, { status: 'completed' });
    res.status(201).json({ status: 'success', data: { feedback_id: feedback._id, attended: feedback.attended } });
  } catch (err) {
    if (err.code === 11000) return bad(res, 409, 'Feedback was already submitted for this viewing');
    bad(res, 500, err.message);
  }
};