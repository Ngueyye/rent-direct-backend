import mongoose from 'mongoose';

export const VIEWING_STATUSES = ['available', 'requested', 'confirmed', 'completed', 'expired', 'cancelled'];

const viewingSchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
  landlord: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  startTime: { type: Date, required: true },
  endTime: { type: Date, required: true },
  status: { type: String, enum: VIEWING_STATUSES, default: 'available' },
  addressUnlocked: { type: Boolean, default: false },
  tenantNote: { type: String },
  requestedAt: { type: Date },
  reminder24Sent: { type: Boolean, default: false },
  reminder2Sent: { type: Boolean, default: false },
}, { timestamps: true });

viewingSchema.index({ listing: 1, startTime: 1 });

export default mongoose.model('Viewing', viewingSchema);