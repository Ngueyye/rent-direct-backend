import Listing from '../models/listing.js';
import Viewing from '../models/viewing.models.js';
import Verification from '../models/verification.model.js';
import Report from '../models/report.js';
import Feedback from '../models/feedback.model.js';

const rentOf = {
  $sum: {
    $map: {
      input: { $filter: { input: '$cost_items', as: 'c', cond: { $eq: ['$$c.type', 'annual_rent'] } } },
      as: 'c',
      in: '$$c.amount_ngn',
    },
  },
};

export const getAnalytics = async (req, res) => {
  try {
    const [byArea, avgRent, rentedCount, viewingCount, pendingVerifications, openReports, feedback] =
      await Promise.all([
        Listing.aggregate([
          { $group: { _id: '$neighbourhood_id', listings: { $sum: 1 } } },
          { $sort: { listings: -1 } },
        ]),
        Listing.aggregate([
          { $addFields: { rent: rentOf } },
          {
            $group: {
              _id: { area: '$neighbourhood_id', property_type: '$property_type' },
              average_annual_rent_ngn: { $avg: '$rent' },
              listings: { $sum: 1 },
            },
          },
          { $sort: { listings: -1 } },
        ]),
        Listing.countDocuments({ status: 'rented' }),
        Viewing.countDocuments({ status: { $in: ['confirmed', 'completed'] } }),
        Verification.countDocuments({ status: 'pending' }),
        Report.countDocuments({ status: 'open' }),
        Feedback.aggregate([
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              attended: { $sum: { $cond: ['$attended', 1, 0] } },
              average_accuracy: { $avg: '$listing_accuracy' },
            },
          },
        ]),
      ]);

    const fb = feedback[0];
    res.status(200).json({
      status: 'success',
      data: {
        listings_by_area: byArea.map((r) => ({ area: r._id, listings: r.listings })),
        average_rent_by_area_and_type: avgRent.map((r) => ({
          area: r._id.area,
          property_type: r._id.property_type,
          average_annual_rent_ngn: Math.round(r.average_annual_rent_ngn || 0),
          listings: r.listings,
        })),
        viewing_to_let_rate: viewingCount ? Number((rentedCount / viewingCount).toFixed(3)) : null,
        attendance_rate: fb ? Number((fb.attended / fb.total).toFixed(3)) : null,
        average_listing_accuracy: fb && fb.average_accuracy ? Number(fb.average_accuracy.toFixed(2)) : null,
        pending_verifications: pendingVerifications,
        open_reports: openReports,
      },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};