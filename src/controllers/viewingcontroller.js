import mongoose from 'mongoose';
import Listing from '../models/listing.js';
import Viewing from '../models/viewing.models.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });
const notFound = (res, what) => bad(res, 404, `${what} not found`);

export const createSlots = async (req, res) => {
  try {
    const { id } = req.params;
    const { slots } = req.body;
    if (!mongoose.isValidObjectId(id)) return notFound(res, 'Listing');
    if (!Array.isArray(slots) || slots.length === 0) {
      return bad(res, 400, 'slots must be a list with at least one { startTime, endTime }');
    }
    const listing = await Listing.findById(id);
    if (!listing) return notFound(res, 'Listing');
    if (listing.status === 'rented') return bad(res, 409, 'Listing is already rented');

    const now = new Date();
    const docs = [];
    for (const s of slots) {
      const start = new Date(s.startTime);
      const end = new Date(s.endTime);
      if (isNaN(start) || isNaN(end) || start >= end) {
        return bad(res, 400, 'Each slot needs a valid startTime before its endTime');
      }
      if (start <= now) return bad(res, 400, 'Slots must be in the future');
      docs.push({ listing: listing._id, landlord: listing.landlord, startTime: start, endTime: end });
    }
    const created = await Viewing.insertMany(docs);
    res.status(201).json({
      status: 'success',
      data: {
        slots: created.map((v) => ({
          slot_id: v._id, start_time: v.startTime, end_time: v.endTime, status: v.status,
        })),
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const getSlots = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return notFound(res, 'Listing');
    const slots = await Viewing.find({
      listing: id, status: 'available', startTime: { $gt: new Date() },
    }).sort('startTime');
    res.status(200).json({
      status: 'success',
      data: slots.map((v) => ({
        slot_id: v._id, start_time: v.startTime, end_time: v.endTime,
      })),
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const requestBooking = async (req, res) => {
  try {
    const { listing_id, slot_id, tenant_note } = req.body;
    if (!mongoose.isValidObjectId(listing_id) || !mongoose.isValidObjectId(slot_id)) {
      return bad(res, 400, 'listing_id and slot_id are required');
    }
    const booking = await Viewing.findOneAndUpdate(
      { _id: slot_id, listing: listing_id, status: 'available', startTime: { $gt: new Date() } },
      {
        $set: {
          status: 'requested',
          requestedAt: new Date(),
          tenantNote: tenant_note ?? null,
          tenant: req.user?._id ?? null,
        },
      },
      { new: true }
    );
    if (!booking) {
      const exists = await Viewing.exists({ _id: slot_id, listing: listing_id });
      return exists
        ? bad(res, 409, 'Slot is already booked or no longer available')
        : notFound(res, 'Slot');
    }
    res.status(201).json({
      status: 'success',
      data: {
        booking_id: booking._id,
        listing_id: booking.listing,
        slot_id: booking._id,
        booking_status: 'pending_confirmation',
        created_at: booking.requestedAt,
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const respondToBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { action } = req.body;
    if (!mongoose.isValidObjectId(id)) return notFound(res, 'Booking');
    if (!['confirm', 'decline'].includes(action)) {
      return bad(res, 400, 'action must be confirm or decline');
    }
    const booking = await Viewing.findById(id);
    if (!booking) return notFound(res, 'Booking');
    if (booking.status !== 'requested') {
      return bad(res, 409, 'Only a booking waiting for confirmation can be changed');
    }
    if (action === 'confirm') {
      booking.status = 'confirmed';
      booking.addressUnlocked = true;
    } else {
      booking.status = 'available';
      booking.tenant = null;
      booking.tenantNote = undefined;
      booking.requestedAt = undefined;
      booking.addressUnlocked = false;
    }
    await booking.save();
    res.status(200).json({
      status: 'success',
      data: {
        booking_id: booking._id,
        booking_status: action === 'confirm' ? 'confirmed' : 'available',
        address_unlocked: booking.addressUnlocked,
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};