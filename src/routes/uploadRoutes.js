import express from 'express';
import imageUpload from '../middleware/imageUpload.js';
import { uploadListingImages } from '../controllers/imageController.js';

const router = express.Router();

router.post('/listing-images', imageUpload, uploadListingImages);

export default router;