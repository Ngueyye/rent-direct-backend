import mongoose from 'mongoose';
import Viewing from '../models/viewing.models.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });
const ACTIVE = ['requested', 'confirmed'];

export const cancelBooking = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Booking not found');

    const booking = await Viewing.findOneAndUpdate(
      { _id: id, status: { $in: ACTIVE } },
      { $set: { status: 'cancelled', addressUnlocked: false } },
      { new: true }
    );
    if (!booking) {
      const found = await Viewing.findById(id);
      return found
        ? bad(res, 409, `Cannot cancel a booking that is ${found.status}`)
        : bad(res, 404, 'Booking not found');
    }

    if (booking.startTime > new Date()) {
      await Viewing.create({
        listing: booking.listing,
        landlord: booking.landlord,
        startTime: booking.startTime,
        endTime: booking.endTime,
      });
    }

    res.status(200).json({
      status: 'success',
      data: { booking_id: booking._id, booking_status: 'cancelled' },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const rescheduleBooking = async (req, res) => {
  try {
    const { id } = req.params;
    const { new_slot_id } = req.body ?? {};
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Booking not found');
    if (!mongoose.isValidObjectId(new_slot_id)) return bad(res, 400, 'new_slot_id is required');
    if (String(id) === String(new_slot_id)) return bad(res, 400, 'Choose a different slot');

    const booking = await Viewing.findById(id);
    if (!booking) return bad(res, 404, 'Booking not found');
    if (!ACTIVE.includes(booking.status)) {
      return bad(res, 409, `Cannot reschedule a booking that is ${booking.status}`);
    }

    const target = await Viewing.findOneAndUpdate(
      { _id: new_slot_id, listing: booking.listing, status: 'available', startTime: { $gt: new Date() } },
      {
        $set: {
          status: booking.status,
          tenant: booking.tenant,
          tenantNote: booking.tenantNote ?? null,
          requestedAt: booking.requestedAt ?? new Date(),
          addressUnlocked: booking.addressUnlocked,
        },
      },
      { new: true }
    );
    if (!target) return bad(res, 409, 'That slot is not available');

    booking.status = 'available';
    booking.tenant = null;
    booking.tenantNote = undefined;
    booking.requestedAt = undefined;
    booking.addressUnlocked = false;
    booking.reminder24Sent = false;
    booking.reminder2Sent = false;
    await booking.save();

    res.status(200).json({
      status: 'success',
      data: {
        booking_id: target._id,
        booking_status: target.status === 'confirmed' ? 'confirmed' : 'pending_confirmation',
        start_time: target.startTime,
        end_time: target.endTime,
      },
    });
  } catch (err) {
    bad(res, 500, err.message);
  }
};