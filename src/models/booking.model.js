import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    listing: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },

    landlord: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },

    startTime: {
      type: Date,
      required: true,
    },

    endTime: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: [
        'available',
        'requested',
        'confirmed',
        'completed',
        'expired',
        'cancelled',
      ],
      default: 'requested',
    },

    addressUnlocked: {
      type: Boolean,
      default: false,
    },

    reminder24Sent: {
      type: Boolean,
      default: false,
    },

    reminder2Sent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Booking =
  mongoose.models.Booking ||
  mongoose.model('Booking', bookingSchema);

export default Booking;