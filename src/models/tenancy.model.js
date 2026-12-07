import mongoose from 'mongoose';

const tenancySchema = new mongoose.Schema({
  listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  method: { type: String, default: 'rent_receipt' },
  landlord_name: { type: String },
  proof_note: { type: String, required: true },
  proof_images: [{ url: String, public_id: String }],
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  rejection_reason: { type: String },
}, { timestamps: true });

export default mongoose.model('Tenancy', tenancySchema);