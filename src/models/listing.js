import mongoose from 'mongoose';

export const COST_TYPES = ['annual_rent', 'service_charge', 'caution_fee', 'legal_fee'];
export const PROPERTY_TYPES = ['self_contain', 'mini_flat', '2_bed', '3_bed', 'duplex', 'terrace', 'shared'];
// draft = landlord only | pending_moderation = admin queue | active = LIVE
// booked = viewing/booking in progress | rented = LET | suspended = rejected/removed
export const LISTING_STATUSES = ['draft', 'pending_moderation', 'active', 'booked', 'rented', 'suspended'];

const costItemSchema = new mongoose.Schema({
  type: { type: String, enum: COST_TYPES, required: true },
  amount_ngn: {
    type: Number,
    required: true,
    min: 0,
    validate: { validator: Number.isInteger, message: 'amount_ngn must be a whole number' },
  },
  frequency: { type: String },
}, { _id: false });

const listingSchema = new mongoose.Schema({
  title: { type: String, required: true, minlength: 10, maxlength: 120 },
  property_type: { type: String, enum: PROPERTY_TYPES, required: true },
  neighbourhood_id: { type: String, required: true },
  address_text: { type: String, required: true },
  cost_items: { type: [costItemSchema], required: true },
  amenities: {
    prepaid_meter: { type: Boolean, default: false },
    water: { type: Boolean, default: false },
    parking: { type: Boolean, default: false },
    security: { type: Boolean, default: false },
  },
  // map pins
  location: {
    lat: { type: Number, min: -90, max: 90 },
    lng: { type: Number, min: -180, max: 180 },
  },
  status: { type: String, enum: LISTING_STATUSES, default: 'pending_moderation' },
  landlord: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  tenant_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  images: [{ url: String }],
  
}, { timestamps: true });

export default mongoose.model('Listing', listingSchema);