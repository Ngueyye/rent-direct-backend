import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

export const uploadListingImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No image uploaded' });
    }

    const folder = path.join('uploads', 'listings');
    fs.mkdirSync(folder, { recursive: true });

    const images = [];

    for (const file of req.files) {
      const small = await sharp(file.buffer)
        .resize({ width: 1920, height: 1080, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 80 })
        .toBuffer();

      const fileName = crypto.randomUUID() + '.jpg';
      fs.writeFileSync(path.join(folder, fileName), small);
      images.push({ url: `/uploads/listings/${fileName}` });
    }

    return res.status(200).json({ status: 'success', data: { images } });
  } catch (error) {
    return res.status(400).json({ status: 'error', message: error.message });
  }
};