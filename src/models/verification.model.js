import mongoose from 'mongoose';

const fileInfo = { name: String, size: Number, url: String, public_id: String };

const verificationSchema = new mongoose.Schema({
  landlord: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  gov_id: fileInfo,
  ownership_proof: fileInfo,
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  admin_note: String,
  reviewedAt: Date,
}, { timestamps: true });

export default mongoose.model('Verification', verificationSchema);