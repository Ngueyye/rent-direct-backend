import { Router } from 'express';
import { requireAdminKey } from '../middleware/adminkey.js';
import { listVerifications, decideVerification, decideListing } from '../controllers/admin.controller.js';
import { listReports, resolveReport } from '../controllers/reportcontroller.js';
import { getAnalytics } from '../controllers/analytics.controller.js';
import { listReviews, listTenancies } from '../controllers/adminqueues.controller.js';

const router = Router();
router.use(requireAdminKey);

router.get('/verifications', listVerifications);
router.patch('/verifications/:id', decideVerification);
router.patch('/listings/:id', decideListing);
router.get('/reports', listReports);
router.patch('/reports/:id', resolveReport);
router.get('/analytics', getAnalytics);
router.get('/reviews', listReviews);
router.get('/tenancies', listTenancies);

export default router;