import { Router } from 'express';
import { createSlots, getSlots, requestBooking, respondToBooking } from '../controllers/viewingcontroller.js';

const router = Router();
router.post('/listings/:id/slots', createSlots);
router.get('/listings/:id/slots', getSlots);
router.post('/bookings', requestBooking);
router.patch('/bookings/:id', respondToBooking);
export default router;