import mongoose from 'mongoose';

export const REPORT_REASONS = [
  'inspection_fee_demand',
  'already_rented',
  'photos_mismatch',
  'price_mismatch',
  'scam',
  'other',
];

const reportSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
  reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  reason: { type: String, enum: REPORT_REASONS, required: true },
  details: { type: String, maxlength: 1000 },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
  admin_note: String,
  resolvedAt: Date,
}, { timestamps: true });

export default mongoose.model('Report', reportSchema);