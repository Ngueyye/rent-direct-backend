import mongoose from 'mongoose';
import Report, { REPORT_REASONS } from '../models/report.js';
import Listing from '../models/listing.js';

const bad = (res, code, message) => res.status(code).json({ status: 'error', message });

export const createReport = async (req, res) => {
  try {
    const { listing_id, reason, details } = req.body ?? {};
    if (!mongoose.isValidObjectId(listing_id)) return bad(res, 400, 'listing_id is required');
    if (!REPORT_REASONS.includes(reason)) {
      return bad(res, 400, `reason must be one of: ${REPORT_REASONS.join(', ')}`);
    }
    if (!(await Listing.exists({ _id: listing_id }))) return bad(res, 404, 'Listing not found');
    const report = await Report.create({ listing: listing_id, reporter: req.user?._id, reason, details });
    res.status(201).json({ status: 'success', data: { report_id: report._id, status: report.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const listReports = async (req, res) => {
  try {
    const status = req.query.status || 'open';
    if (!['open', 'resolved', 'dismissed'].includes(status)) {
      return bad(res, 400, 'status must be open, resolved or dismissed');
    }
    const items = await Report.find({ status }).sort('createdAt');
    res.status(200).json({ status: 'success', data: items });
  } catch (err) {
    bad(res, 500, err.message);
  }
};

export const resolveReport = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, note } = req.body ?? {};
    if (!mongoose.isValidObjectId(id)) return bad(res, 404, 'Report not found');
    if (!['suspend_listing', 'dismiss'].includes(action)) {
      return bad(res, 400, 'action must be suspend_listing or dismiss');
    }
    const report = await Report.findById(id);
    if (!report) return bad(res, 404, 'Report not found');
    if (report.status !== 'open') return bad(res, 409, 'This report was already handled');

    if (action === 'suspend_listing') {
      await Listing.findByIdAndUpdate(report.listing, { status: 'suspended' });
      report.status = 'resolved';
    } else {
      report.status = 'dismissed';
    }
    report.admin_note = typeof note === 'string' ? note.slice(0, 500) : undefined;
    report.resolvedAt = new Date();
    await report.save();
    res.status(200).json({ status: 'success', data: { report_id: report._id, status: report.status } });
  } catch (err) {
    bad(res, 500, err.message);
  }
};