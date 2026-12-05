import { Router } from 'express';
import { videoUpload } from '../middleware/videoupload.js';
import { uploadWalkthroughVideo } from '../controllers/videoController.js';

const router = Router();

router.post(
  '/walkthrough-video',
  (req, res, next) => {
    videoUpload(req, res, (err) => {
      if (err) {
        return res.status(400).json({
          status: 'error',
          message: err.code === 'LIMIT_FILE_SIZE' ? 'Video must be 50 MB or less' : err.message,
        });
      }
      next();
    });
  },
  uploadWalkthroughVideo
);

export default router;