import { Router } from 'express';
import { createListing, getListings, updateListingStatus, getListingByID } from '../controllers/listingcontroller.js';

const router = Router();
router.get('/', getListings);
router.post('/', createListing);
router.get('/:id', getListingByID);
router.patch('/:id/status', updateListingStatus);
export default router;