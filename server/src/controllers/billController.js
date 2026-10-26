import Bill from '../models/Bill.js';
import Squad, { memberId } from '../models/Squad.js';
import { asyncHandler } from '../middleware/errors.js';
import { computeBill, recomputeTransfers } from '../utils/settlement.js';
import { findSquadForMember } from './squadController.js';

// Send a bill plus everything the app worked out from it.
function billResponse(bill) {
  const summary = computeBill(bill);
  // Give each computed transfer the id and status of the saved one it matches.
  summary.transfers = recomputeTransfers(bill, summary);
  return { bill: billDetail(bill), summary };
}

// The bill as the client sees it. Every id is called "id", never "_id".
function billDetail(bill) {
  return {
    id: bill._id,
    squad: bill.squad,
    title: bill.title,
    currency: bill.currency,
    date: bill.date,
    createdBy: bill.createdBy,
    confirmed: bill.confirmed,
    remainderHolder: bill.remainderHolder,
    participants: bill.participants.map((participant) => ({
      user: participant.user,
      name: participant.name,
      attended: participant.attended,
    })),
    items: bill.items.map((item) => ({
      id: item._id,
      name: item.name,
      type: item.type,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      orderBy: item.orderBy.map((order) => ({
        participant: order.participant,
        quantity: order.quantity,
      })),
      sharedWith: item.sharedWith,
    })),
    payments: bill.payments.map((payment) => ({
      participant: payment.participant,
      amount: payment.amount,
    })),
    transfers: bill.transfers.map((transfer) => ({
      id: transfer._id,
      from: transfer.from,
      to: transfer.to,
      amount: transfer.amount,
      status: transfer.status,
      paidAt: transfer.paidAt,
    })),
  };
}

// Turn the computed transfers into documents we can save.
function toStoredTransfers(transfers) {
  return transfers.map((transfer) => {
    const stored = {
      from: transfer.from,
      to: transfer.to,
      amount: transfer.amount,
      status: transfer.status,
      paidAt: transfer.paidAt,
    };
    if (transfer.id) {
      stored._id = transfer.id;
    }
    return stored;
  });
}

// Check that every participant is a real member of the squad.
function validateParticipants(squad, participants) {
  const memberIds = new Set(squad.members.map((member) => String(memberId(member))));
  for (const participant of participants) {
    if (!memberIds.has(String(participant.user))) {
      return 'One of the participants is not a member of this squad.';
    }
  }
  return null;
}

export const createBill = asyncHandler(async (req, res) => {
  const squad = await findSquadForMember(req.params.squadId, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  const title = (req.body.title || '').trim() || 'Untitled bill';
  const currency = req.body.currency || 'ETB';
  const date = req.body.date ? new Date(req.body.date) : new Date();

  // A new bill starts with everyone in the squad, present.
  const participants = squad.members.map((member) => ({
    user: memberId(member),
    name: member.user.name,
    attended: true,
  }));

  const bill = await Bill.create({
    squad: squad._id,
    title,
    currency,
    date,
    createdBy: req.user._id,
    participants,
  });

  res.status(201).json(billResponse(bill));
});

export const getBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.billId);
  if (!bill) {
    return res.status(404).json({ error: 'That bill no longer exists.' });
  }

  const squad = await findSquadForMember(bill.squad, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  res.json(billResponse(bill));
});

export const updateBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.billId);
  if (!bill) {
    return res.status(404).json({ error: 'That bill no longer exists.' });
  }

  const squad = await findSquadForMember(bill.squad, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  const body = req.body || {};

  if (body.participants) {
    const problem = validateParticipants(squad, body.participants);
    if (problem) return res.status(400).json({ error: problem });
    bill.participants = body.participants;
  }

  if (body.title !== undefined) bill.title = String(body.title).trim() || 'Untitled bill';
  if (body.currency !== undefined) bill.currency = body.currency;
  if (body.date !== undefined) bill.date = new Date(body.date);
  if (body.items !== undefined) bill.items = body.items;
  if (body.payments !== undefined) bill.payments = body.payments;
  if (body.confirmed !== undefined) bill.confirmed = Boolean(body.confirmed);
  if (body.remainderHolder !== undefined) {
    bill.remainderHolder = body.remainderHolder || null;
  }

  // Every participant referenced by an item or a payment has to be in the bill.
  const participantIds = new Set(bill.participants.map((participant) => String(participant.user)));
  const usesOnlyParticipants = [...bill.items, ...bill.payments].every((entry) => {
    const references = entry.type === 'shared' ? entry.sharedWith || [] : [];
    const orderReferences = entry.orderBy || [];
    const paymentReferences = entry.participant ? [entry.participant] : [];
    return [...references, ...orderReferences.map((o) => o.participant), ...paymentReferences].every(
      (id) => participantIds.has(String(id))
    );
  });
  if (!usesOnlyParticipants) {
    return res.status(400).json({ error: 'Items and payments can only reference people in this bill.' });
  }

  // Recompute the settlement, but keep the status of transfers that already existed.
  const summary = computeBill(bill);
  bill.transfers = toStoredTransfers(recomputeTransfers(bill, summary));
  await bill.save();

  res.json(billResponse(bill));
});

export const deleteBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.billId);
  if (!bill) {
    return res.status(404).json({ error: 'That bill no longer exists.' });
  }

  const squad = await findSquadForMember(bill.squad, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  const isOwner = String(bill.createdBy) === String(req.user._id);
  const isSquadOwner = String(squad.createdBy) === String(req.user._id);
  if (!isOwner && !isSquadOwner) {
    return res.status(403).json({ error: 'Only the person who created this bill can delete it.' });
  }

  await bill.deleteOne();
  res.json({ ok: true });
});

/**
 * Mark a transfer as paid. Only the person receiving the money can do this.
 */
export const updateTransfer = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.billId);
  if (!bill) {
    return res.status(404).json({ error: 'That bill no longer exists.' });
  }

  const squad = await findSquadForMember(bill.squad, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  const transfer = bill.transfers.find(
    (entry) => String(entry._id) === String(req.params.transferId)
  );
  if (!transfer) {
    return res.status(404).json({ error: 'That transfer is no longer part of the bill.' });
  }

  // The receiver confirms the money arrived. Nobody else can flip this.
  if (String(transfer.to) !== String(req.user._id)) {
    return res.status(403).json({
      error: 'Only the person waiting to receive this money can mark it as paid.',
    });
  }

  const status = req.body.status;
  if (status !== 'paid' && status !== 'pending') {
    return res.status(400).json({ error: 'Status has to be "paid" or "pending".' });
  }

  transfer.status = status;
  transfer.paidAt = status === 'paid' ? new Date() : null;
  await bill.save();

  res.json(billResponse(bill));
});
