import Squad from '../models/Squad.js';
import Bill from '../models/Bill.js';
import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import { asyncHandler } from '../middleware/errors.js';
import { generateJoinCode } from '../utils/joinCode.js';
import { buildHistory } from '../utils/history.js';

async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

// Shape a squad for the client. The join code is only useful to the owner.
function squadSummary(squad, currentUserId) {
  const isOwner = String(squad.createdBy) === String(currentUserId);
  return {
    id: squad._id,
    name: squad.name,
    joinCode: isOwner ? squad.joinCode : undefined,
    memberCount: squad.members.length,
    createdAt: squad.createdAt,
    myRole: squad.roleOf(currentUserId),
  };
}

function squadDetail(squad, currentUserId) {
  const isOwner = String(squad.createdBy) === String(currentUserId);
  return {
    id: squad._id,
    name: squad.name,
    joinCode: isOwner ? squad.joinCode : undefined,
    createdAt: squad.createdAt,
    createdBy: squad.createdBy,
    myRole: squad.roleOf(currentUserId),
    members: squad.members.map((member) => ({
      id: member.user._id,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
      joinedAt: member.joinedAt,
    })),
  };
}

// Load a squad the current user is allowed to see.
// Returns null when the squad does not exist or the user is not a member.
export async function findSquadForMember(squadId, userId) {
  const squad = await Squad.findById(squadId).populate('members.user', 'name email');
  if (!squad) return null;
  if (!squad.hasMember(userId)) return null;
  return squad;
}

export const listMySquads = asyncHandler(async (req, res) => {
  const squads = await Squad.find({ 'members.user': req.user._id })
    .populate('members.user', 'name email')
    .sort({ createdAt: -1 });

  const billCounts = await Bill.aggregate([
    { $group: { _id: '$squad', count: { $sum: 1 } } },
  ]);
  const countBySquad = new Map(billCounts.map((entry) => [String(entry._id), entry.count]));

  const result = squads.map((squad) => {
    const summary = squadSummary(squad, req.user._id);
    return { ...summary, billCount: countBySquad.get(String(squad._id)) || 0 };
  });

  res.json({ squads: result });
});

export const createSquad = asyncHandler(async (req, res) => {
  const name = (req.body.name || '').trim();
  const password = req.body.password || '';

  if (!name) return res.status(400).json({ error: 'Give your squad a name.' });
  if (password.length < 4) {
    return res.status(400).json({ error: 'The squad password needs at least 4 characters.' });
  }

  const passwordHash = await hashPassword(password);

  const squad = new Squad({
    name,
    joinCode: generateJoinCode(),
    passwordHash,
    createdBy: req.user._id,
    members: [{ user: req.user._id, role: 'owner', joinedAt: new Date() }],
  });
  await squad.save();

  await squad.populate('members.user', 'name email');
  res.status(201).json({ squad: squadDetail(squad, req.user._id) });
});

export const joinSquad = asyncHandler(async (req, res) => {
  const joinCode = (req.body.joinCode || '').trim().toUpperCase();
  const password = req.body.password || '';

  if (!joinCode || !password) {
    return res.status(400).json({ error: 'Enter the squad code and password.' });
  }

  const squad = await Squad.findOne({ joinCode });
  if (!squad) {
    return res.status(404).json({ error: 'No squad with that code.' });
  }

  const passwordMatches = await squad.checkPassword(password);
  if (!passwordMatches) {
    return res.status(400).json({ error: 'Wrong squad password.' });
  }

  if (!squad.hasMember(req.user._id)) {
    await squad.addMember(req.user._id, 'member');
  }

  await squad.populate('members.user', 'name email');
  res.json({ squad: squadDetail(squad, req.user._id) });
});

export const getSquad = asyncHandler(async (req, res) => {
  const squad = await findSquadForMember(req.params.squadId, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }
  res.json({ squad: squadDetail(squad, req.user._id) });
});

export const addMember = asyncHandler(async (req, res) => {
  const squad = await findSquadForMember(req.params.squadId, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }
  if (squad.roleOf(req.user._id) !== 'owner') {
    return res.status(403).json({ error: 'Only the squad owner can add members.' });
  }

  const email = (req.body.email || '').trim().toLowerCase();
  if (!email.includes('@')) {
    return res.status(400).json({ error: 'Enter the email of the person you want to add.' });
  }

  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ error: 'No account with that email yet. Ask them to sign up first.' });
  }
  if (squad.hasMember(user._id)) {
    return res.status(409).json({ error: 'That person is already in the squad.' });
  }

  await squad.addMember(user._id, 'member');
  await squad.populate('members.user', 'name email');
  res.json({ squad: squadDetail(squad, req.user._id) });
});

export const removeMember = asyncHandler(async (req, res) => {
  const squad = await findSquadForMember(req.params.squadId, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }
  if (squad.roleOf(req.user._id) !== 'owner') {
    return res.status(403).json({ error: 'Only the squad owner can remove members.' });
  }
  if (String(squad.createdBy) === String(req.params.userId)) {
    return res.status(400).json({ error: 'The owner cannot be removed from the squad.' });
  }

  await squad.removeMember(req.params.userId);
  await squad.populate('members.user', 'name email');
  res.json({ squad: squadDetail(squad, req.user._id) });
});

export const listBills = asyncHandler(async (req, res) => {
  const squad = await findSquadForMember(req.params.squadId, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  const bills = await Bill.find({ squad: squad._id }).sort({ date: -1, createdAt: -1 });
  res.json({ bills: bills.map((bill) => billListEntry(bill)) });
});

export const getHistory = asyncHandler(async (req, res) => {
  const squad = await findSquadForMember(req.params.squadId, req.user._id);
  if (!squad) {
    return res.status(404).json({ error: 'Squad not found, or you are not a member of it.' });
  }

  const bills = await Bill.find({ squad: squad._id }).sort({ date: -1, createdAt: -1 });
  res.json({ history: buildHistory(bills) });
});

// A compact version of a bill, for lists and history.
export function billListEntry(bill) {
  return {
    id: bill._id,
    title: bill.title,
    currency: bill.currency,
    date: bill.date,
    confirmed: bill.confirmed,
    participantCount: bill.participants.length,
    itemCount: bill.items.length,
    createdBy: bill.createdBy,
  };
}
