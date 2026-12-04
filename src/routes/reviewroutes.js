import { Router } from 'express';
import { requireAdminKey } from '../middleware/adminkey.js';
import {
  verifyTenancy, decideTenancy, createReview, moderateReview, respondToReview, getListingReviews,
} from '../controllers/review.controller.js';

const router = Router();
router.post('/tenancies/verify', verifyTenancy);
router.patch('/tenancies/:id', requireAdminKey, decideTenancy);
router.post('/reviews', createReview);
router.patch('/reviews/:id/moderation', requireAdminKey, moderateReview);
router.post('/reviews/:id/responses', respondToReview);
router.get('/listings/:id/reviews', getListingReviews);
export default router;