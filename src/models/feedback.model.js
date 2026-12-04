import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Viewing', required: true, unique: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  attended: { type: Boolean, required: true },
  listing_accuracy: { type: Number, min: 1, max: 5 },
  comment: { type: String, maxlength: 500 },
}, { timestamps: true });

export default mongoose.model('Feedback', feedbackSchema);