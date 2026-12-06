import express from 'express';
import {
  createListing, updateDraft, submitListing, getMyListings, deleteListing,
  updatelistingStatus, getListings, getCompareListings, getListingByID,
  getListingsByStatus, reviewListing, getMetrics,
} from '../controllers/listingController.js';

// CHECK THESE TWO LINES against your real middleware files:
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';

const router = express.Router();

// Public (tenants): live listings only
router.get('/', getListings);
router.get('/compare', getCompareListings);

// Landlord
router.get('/mine', protect, authorize('landlord'), getMyListings);
router.post('/', protect, authorize('landlord'), createListing);

// Admin (must stay ABOVE the /:id routes)
router.get('/admin/queue', protect, authorize('admin'), getListingsByStatus);
router.get('/admin/metrics', protect, authorize('admin'), getMetrics);
router.patch('/admin/:id/review', protect, authorize('admin'), reviewListing);

// Single listing
router.get('/:id', getListingByID);
router.patch('/:id', protect, authorize('landlord'), updateDraft);
router.patch('/:id/submit', protect, authorize('landlord'), submitListing);
router.patch('/:id/status', protect, authorize('landlord', 'admin'), updatelistingStatus);
router.delete('/:id', protect, authorize('landlord', 'admin'), deleteListing);

export default router;