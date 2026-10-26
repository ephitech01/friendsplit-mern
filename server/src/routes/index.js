import express from 'express';
import authRoutes from './auth.js';
import squadRoutes from './squad.js';
import billRoutes from './bill.js';

const router = express.Router();

router.use(authRoutes);
router.use(squadRoutes);
router.use(billRoutes);

export default router;
