import express from 'express';
import { protect } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import imageUpload from '../middleware/imageUpload.js';
import { submitTenancyProof, getMyTenancies, getTenancyQueue, reviewTenancy } from '../controllers/tenancy.controller.js';

const router = express.Router();

router.post('/verify', protect, imageUpload, submitTenancyProof);
router.get('/mine', protect, getMyTenancies);
router.get('/admin/queue', protect, authorize('admin'), getTenancyQueue);
router.patch('/admin/:id/review', protect, authorize('admin'), reviewTenancy);

export default router;