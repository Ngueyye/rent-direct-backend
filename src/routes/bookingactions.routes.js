import { Router } from 'express';
import { cancelBooking, rescheduleBooking } from '../controllers/bookingactions.controller.js';

const router = Router();
router.post('/bookings/:id/cancel', cancelBooking);
router.post('/bookings/:id/reschedule', rescheduleBooking);
export default router;