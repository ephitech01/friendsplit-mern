import express from 'express';
import { getBill, updateBill, deleteBill, updateTransfer } from '../controllers/billController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

router.get('/bills/:billId', getBill);
router.put('/bills/:billId', updateBill);
router.delete('/bills/:billId', deleteBill);

router.patch('/bills/:billId/transfers/:transferId', updateTransfer);

export default router;
