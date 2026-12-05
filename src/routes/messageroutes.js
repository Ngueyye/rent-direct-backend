import { Router } from 'express';
import { sendMessage, getConversation } from '../controllers/messagecontroller.js';

const router = Router();

router.post('/', sendMessage);
router.get('/', getConversation);

export default router;