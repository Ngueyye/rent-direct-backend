import sharp from 'sharp';
import { uploadBuffer } from '../utils/cloudinary.js';

export const uploadListingImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No image uploaded' });
    }

    const images = [];

    for (const file of req.files) {
      const small = await sharp(file.buffer)
        .resize({ width: 1920, height: 1080, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();

      const result = await uploadBuffer(small, 'rentdirect/listings');
      images.push({ url: result.secure_url, public_id: result.public_id });
    }

    res.status(201).json({ status: 'success', data: { images } });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};