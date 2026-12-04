import { Router } from 'express';
import { submitFeedback } from '../controllers/feedback.controller.js';

const router = Router();
router.post('/bookings/:id/feedback', submitFeedback);
export default router;