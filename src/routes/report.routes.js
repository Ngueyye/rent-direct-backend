import { Router } from 'express';
import { createReport } from '../controllers/reportcontroller.js';

const router = Router();
router.post('/reports', createReport);
export default router;