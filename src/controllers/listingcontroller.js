import mongoose from 'mongoose';
import Listing, { LISTING_STATUSES } from '../models/listing.js';
import { notifyUser } from '../utils/notify.js';
import {geocode} from '../utils/geocode.js';

// ---------- helpers ----------
const total = (items) => items.reduce((sum, i) => sum + i.amount_ngn, 0);
const rentOf = (items) => items.find((i) => i.type === 'annual_rent')?.amount_ngn ?? 0;

// CHECK: these must match the values in your user model
const VERIFIED = 'verified';
const REJECTED = 'rejected';

const isAdmin = (req) => req.user?.role === 'admin';
const isOwner = (req, listing) =>
  Boolean(req.user?.id) && String(listing.landlord) === String(req.user.id);

const notFound = (res) =>
  res.status(404).json({ status: 'error', message: 'Listing not found' });

const safeNotify = async (userId, message) => {
  try {
    if (userId) await notifyUser(userId, message);
  } catch (e) {
    // a failed notification must never break the main action
  }
};

// Updates landlord verification_status only if the User model has that field
const setLandlordVerification = async (landlordId, value) => {
  const User = mongoose.models.User;
  if (!User || !landlordId) return;
  if (!User.schema.path('verification_status')) return;
  await User.findByIdAndUpdate(landlordId, { verification_status: value });
};

// Allowed moves for the generic status endpoint (landlord/admin)
const allowedTransitions = {
  active: ['booked', 'rented', 'suspended'],
  booked: ['active', 'rented', 'suspended'],
};

const EDITABLE_FIELDS = [
  'title', 'property_type', 'neighbourhood_id', 'address_text',
  'cost_items', 'amenities', 'location', 'images',
];

// ---------- LANDLORD ----------

// Create listing. Draft if {status:"draft"}, otherwise goes to the admin queue.
// It can NEVER be created as active.
export const createListing = async (req, res) => {
  try {
    const items = req.body.cost_items;
    if (!Array.isArray(items) || !items.some((i) => i.type === 'annual_rent')) {
      return res.status(400).json({ status: 'error', message: 'cost_items must include annual_rent' });
    }
    const status = req.body.status === 'draft' ? 'draft' : 'pending_moderation';
    let location = req.body.location;
if (!location?.lat && req.body.address_text) location = (await geocode(req.body.address_text)) ?? location;
const listing = await Listing.create({
  ...req.body,
  location,
  tenant_id: undefined,
  status,
      ...(req.user?.id && { landlord: req.user.id }),
    });
    res.status(201).json({
      status: 'success',
      data: {
        listing_id: listing._id,
        status: listing.status,
        total_move_in_cost_ngn: total(listing.cost_items),
        created_at: listing.createdAt,
      },
    });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ status: 'error', message: err.message });
    }
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Edit a draft (own drafts only)
export const updateDraft = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return notFound(res);
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res);
    if (!isAdmin(req) && !isOwner(req, listing)) {
      return res.status(403).json({ status: 'error', message: 'Not your listing' });
    }
    if (listing.status !== 'draft') {
      return res.status(409).json({ status: 'error', message: 'Only drafts can be edited' });
    }
    EDITABLE_FIELDS.forEach((f) => {
      if (req.body[f] !== undefined) listing[f] = req.body[f];
    });
    await listing.save();
    res.status(200).json({ status: 'success', data: { listing_id: listing._id, status: listing.status } });
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ status: 'error', message: err.message });
    }
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Submit a draft to the admin queue: draft -> pending_moderation
export const submitListing = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return notFound(res);
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res);
    if (!isAdmin(req) && !isOwner(req, listing)) {
      return res.status(403).json({ status: 'error', message: 'Not your listing' });
    }
    if (listing.status !== 'draft') {
      return res.status(409).json({ status: 'error', message: 'Only drafts can be submitted' });
    }
    listing.status = 'pending_moderation';
    await listing.save();
    res.status(200).json({ status: 'success', data: { listing_id: listing._id, status: listing.status } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Landlord's own listings. Optional ?status=draft|active|rented|suspended|pending_moderation
export const getMyListings = async (req, res) => {
  try {
    const filter = { landlord: req.user.id };
    if (req.query.status) {
      if (!LISTING_STATUSES.includes(req.query.status)) {
        return res.status(400).json({ status: 'error', message: 'Invalid status' });
      }
      filter.status = req.query.status;
    }
    const listings = await Listing.find(filter).sort({ createdAt: -1 });
    res.status(200).json({
      status: 'success',
      data: listings.map((l) => ({
        listing_id: l._id,
        title: l.title,
        property_type: l.property_type,
        neighbourhood_id: l.neighbourhood_id,
        total_move_in_cost_ngn: total(l.cost_items),
        status: l.status,
        location: l.location,
        created_at: l.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Delete: landlord can delete own draft/suspended listing, admin can delete any
export const deleteListing = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return notFound(res);
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res);
    if (!isAdmin(req)) {
      if (!isOwner(req, listing)) {
        return res.status(403).json({ status: 'error', message: 'Not your listing' });
      }
      if (!['draft', 'suspended'].includes(listing.status)) {
        return res.status(409).json({ status: 'error', message: 'Only draft or suspended listings can be deleted' });
      }
    }
    await listing.deleteOne();
    res.status(200).json({ status: 'success', message: 'Listing deleted' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Landlord/admin: Live -> Booked -> Let (rented). Suspend.
export const updatelistingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) return notFound(res);
    if (!LISTING_STATUSES.includes(status) || ['draft', 'pending_moderation'].includes(status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid status' });
    }
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res);
    if (req.user && !isAdmin(req) && !isOwner(req, listing)) {
      return res.status(403).json({ status: 'error', message: 'Not your listing' });
    }
    if (listing.status === 'rented') {
      return res.status(409).json({ status: 'error', message: 'Listing is already rented' });
    }
    const allowed = allowedTransitions[listing.status] || [];
    if (!allowed.includes(status)) {
      return res.status(400).json({ status: 'error', message: `Cannot transition from ${listing.status} to ${status}` });
    }

    const previousStatus = listing.status;
    listing.status = status;
    await listing.save();

    if (status === 'booked' || status === 'rented') {
      const message =
        status === 'booked'
          ? `Your listing "${listing.title}" has been booked. Please contact the tenant to finalize the rental process.`
          : `Your listing "${listing.title}" has been rented.`;
      await safeNotify(listing.tenant_id, message);
    }

    res.status(200).json({
      status: 'success',
      data: { listing_id: listing._id, status: listing.status, previous_status: previousStatus },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Old name still works
export const updateListingStatus = updatelistingStatus;

// ---------- TENANT (public) ----------

// Search: ONLY active (admin-approved) listings. Includes location for map pins.
export const getListings = async (req, res) => {
  try {
    const { neighbourhood_id, property_type, max_rent, max_total, has_prepaid_meter, has_water, has_security } = req.query;
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const perPage = 20;

    const filter = { status: 'active' };
    if (neighbourhood_id) filter.neighbourhood_id = neighbourhood_id;
    if (property_type) filter.property_type = property_type;
    if (max_rent) {
      filter.cost_items = { $elemMatch: { type: 'annual_rent', amount_ngn: { $lte: Number(max_rent) } } };
    }
    if (max_total) {
      filter.$expr = { $lte: [{ $sum: '$cost_items.amount_ngn' }, Number(max_total)] };
    }
    if (has_prepaid_meter === 'true') filter['amenities.prepaid_meter'] = true;
    if (has_water === 'true') filter['amenities.water'] = true;
    if (has_security === 'true') filter['amenities.security'] = true;

    const [listings, totalResults] = await Promise.all([
      Listing.find(filter).sort({ createdAt: -1 }).skip((page - 1) * perPage).limit(perPage),
      Listing.countDocuments(filter),
    ]);

    res.status(200).json({
      status: 'success',
      meta: { page, per_page: perPage, total_results: totalResults },
      data: listings.map((l) => ({
        listing_id: l._id,
        title: l.title,
        property_type: l.property_type,
        neighbourhood_id: l.neighbourhood_id,
        annual_rent_ngn: rentOf(l.cost_items),
        total_move_in_cost_ngn: total(l.cost_items),
        amenities: l.amenities,
        location: l.location,
        cover_image_url: l.images?.[0]?.url ?? null,
      })),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Compare: GET /listings/compare?ids=id1,id2,id3 (2 to 4 active listings)
export const getCompareListings = async (req, res) => {
  try {
    const ids = String(req.query.ids || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length < 2 || ids.length > 4) {
      return res.status(400).json({ status: 'error', message: 'Provide 2 to 4 listing ids in ?ids=' });
    }
    if (!ids.every((i) => mongoose.isValidObjectId(i))) {
      return res.status(400).json({ status: 'error', message: 'Invalid listing id' });
    }
    const listings = await Listing.find({ _id: { $in: ids }, status: 'active' });
    res.status(200).json({
      status: 'success',
      data: listings.map((l) => ({
        listing_id: l._id,
        title: l.title,
        property_type: l.property_type,
        neighbourhood_id: l.neighbourhood_id,
        annual_rent_ngn: rentOf(l.cost_items),
        total_move_in_cost_ngn: total(l.cost_items),
        cost_items: l.cost_items,
        amenities: l.amenities,
        location: l.location,
      })),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Single listing. Non-active listings are visible only to owner/admin.
// Address stays hidden from tenants until a viewing is confirmed.
export const getListingByID = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return notFound(res);
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res);

    const privileged = isAdmin(req) || isOwner(req, listing);
    if (listing.status !== 'active' && !privileged) return notFound(res);

    // TODO: set true once booking module confirms a viewing for this tenant
    const viewingConfirmed = false;

    res.status(200).json({
      status: 'success',
      data: {
        listing_id: listing._id,
        title: listing.title,
        property_type: listing.property_type,
        neighbourhood_id: listing.neighbourhood_id,
        address_text: privileged || viewingConfirmed ? listing.address_text : undefined,
        cost_items: listing.cost_items,
        total_move_in_cost_ngn: total(listing.cost_items),
        amenities: listing.amenities,
        location: listing.location,
        images: listing.images,
        status: listing.status,
        landlord: listing.landlord,
        created_at: listing.createdAt,
        updated_at: listing.updatedAt,
        viewing_confirmed: viewingConfirmed,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// ---------- ADMIN ----------

// Queue by status (default: pending). Shows landlord details with each listing.
export const getListingsByStatus = async (req, res) => {
  try {
    const status = req.query.status || 'pending_moderation';
    if (!LISTING_STATUSES.includes(status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid status' });
    }
    let query = Listing.find({ status }).sort({ createdAt: -1 });
    if (mongoose.models.User) {
      query = query.populate('landlord', 'name email phone verification_status');
    }
    const listings = await query;
    res.status(200).json({
      status: 'success',
      data: listings.map((l) => ({
        listing_id: l._id,
        title: l.title,
        property_type: l.property_type,
        neighbourhood_id: l.neighbourhood_id,
        address_text: l.address_text,
        total_move_in_cost_ngn: total(l.cost_items),
        status: l.status,
        location: l.location,
        landlord: l.landlord,
        created_at: l.createdAt,
      })),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Approve -> active (LIVE) | Reject -> suspended.
// Also updates the landlord's verification so listing + verification move together.
export const reviewListing = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body;
    const newStatus = { approve: 'active', reject: 'suspended' }[action];

    if (!newStatus) {
      return res.status(400).json({ status: 'error', message: 'action must be approve or reject' });
    }
    if (!mongoose.isValidObjectId(id)) return notFound(res);
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res);
    if (!['pending_moderation', 'suspended'].includes(listing.status)) {
      return res.status(409).json({ status: 'error', message: 'Only pending or suspended listings can be reviewed' });
    }

    listing.status = newStatus;
    await listing.save();

    await setLandlordVerification(listing.landlord, action === 'approve' ? VERIFIED : REJECTED);
    await safeNotify(
      listing.landlord,
      action === 'approve'
        ? `Your listing "${listing.title}" has been approved and is now live.`
        : `Your listing "${listing.title}" was rejected.`
    );

    res.status(200).json({ status: 'success', data: { listing_id: listing._id, status: listing.status } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};

// Counts per status for the metrics cards
export const getMetrics = async (req, res) => {
  try {
    const rows = await Listing.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const data = Object.fromEntries(LISTING_STATUSES.map((s) => [s, 0]));
    rows.forEach((r) => { data[r._id] = r.count; });
    res.status(200).json({ status: 'success', data });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};