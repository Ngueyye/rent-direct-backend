import mongoose from 'mongoose';

const score = { type: Number, min: 1, max: 5, required: true };

const reviewSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
  tenancy: { type: mongoose.Schema.Types.ObjectId, ref: 'Tenancy', required: true, unique: true },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  ratings: {
    property_condition: score,
    landlord_responsiveness: score,
    water_supply: score,
    power_supply: score,
    security: score,
    flood_safety: score,
  },
  overall_score: { type: Number },
  comment: { type: String, maxlength: 1000 },
  moderation_status: { type: String, enum: ['pending_review', 'approved', 'rejected'], default: 'pending_review' },
  landlord_response: { text: String, respondedAt: Date },
}, { timestamps: true });

export default mongoose.model('Review', reviewSchema);