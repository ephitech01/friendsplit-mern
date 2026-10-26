import express from 'express';
import {
  listMySquads,
  createSquad,
  joinSquad,
  getSquad,
  addMember,
  removeMember,
  listBills,
  getHistory,
} from '../controllers/squadController.js';
import { createBill } from '../controllers/billController.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth);

router.get('/squads', listMySquads);
router.post('/squads', createSquad);
router.post('/squads/join', joinSquad);

router.get('/squads/:squadId', getSquad);
router.post('/squads/:squadId/members', addMember);
router.delete('/squads/:squadId/members/:userId', removeMember);

router.get('/squads/:squadId/bills', listBills);
router.post('/squads/:squadId/bills', createBill);
router.get('/squads/:squadId/history', getHistory);

export default router;
