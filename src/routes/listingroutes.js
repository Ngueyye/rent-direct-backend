import express from 'express';
import { getAdminQueue, reviewListingTogether } from '../controllers/adminlisting.controller.js';
import {
  createListing, updateDraft, updateListing, submitListing, getMyListings, deleteListing,
  updatelistingStatus, getListings, getCompareListings, getListingByID,
  getListingsByStatus, reviewListing, getMetrics,
} from '../controllers/listingcontroller.js';

// CHECK THESE TWO LINES against your real middleware files:
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { requireAdminKey } from '../middleware/adminkey.js';
import {getMapListings} from '../controllers/map.controller.js'
const router = express.Router();

// Public (tenants): live listings only
router.get('/', getListings);
router.get('/compare', getCompareListings);
router.get('/map', getMapListings);

// Landlord
router.post('/', protect, authorize('landlord'), createListing);
router.get('/mine', protect, authorize('landlord'), getMyListings);
router.patch('/:id', protect, updateListing);

// Admin (must stay ABOVE the /:id routes)
router.get('/admin/queue', requireAdminKey, getAdminQueue);
router.get('/admin/metrics', requireAdminKey, getMetrics);
router.patch('/admin/:id/review', requireAdminKey, reviewListingTogether);

// Single listing
router.get('/:id', getListingByID);
router.patch('/:id', protect, authorize('landlord'), updateDraft);
router.patch('/:id/submit', protect, authorize('landlord'), submitListing);
router.patch('/:id/status', protect, authorize('landlord', 'admin'), updatelistingStatus);
router.delete('/:id', protect, authorize('landlord', 'admin'), deleteListing);


export default router;