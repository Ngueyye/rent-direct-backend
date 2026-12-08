import { Router } from 'express';
import { kycUpload } from '../middleware/upload.js';
import { submitVerification } from '../controllers/verificationcontroller.js';
import { getMyVerificationStatus } from '../controllers/admincontroller.js';
import { protect } from '../middleware/auth.middleware.js';


const router = Router();
router.post('/verifications', kycUpload, submitVerification);
router.get('/landlords/verifications/me', protect,  getMyVerificationStatus);
export default router;