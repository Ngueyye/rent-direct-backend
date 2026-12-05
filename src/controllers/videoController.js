import { uploadAny } from '../utils/cloudinary.js';

export const uploadWalkthroughVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ status: 'error', message: 'No video uploaded (form-data field name: video)' });
    }
    const result = await uploadAny(req.file.buffer, 'rentdirect/videos', 'video');
    res.status(201).json({
      status: 'success',
      data: { video: { url: result.secure_url, public_id: result.public_id, duration_seconds: result.duration ?? null } },
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
};