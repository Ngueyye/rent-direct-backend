// src/routes/userroutes.js
import express from 'express';
import { protect } from '../middleware/auth.middleware.js'; // adjust to your actual middleware filename

const router = express.Router();

router.get('/me', protect, (req, res) => {
  return res.status(200).json({
    status: 'success',
    data: {
      user: req.user,
    },
  });
});

export default router;