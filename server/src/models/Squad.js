import mongoose, { ObjectId } from 'mongoose';
import bcrypt from 'bcryptjs';

const squadMemberSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['owner', 'member'], default: 'member' },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const squadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Short code the squad shares around, so people do not have to copy a long id.
    joinCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    // The squad password. Stored hashed, never in plain text.
    passwordHash: { type: String, required: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    members: { type: [squadMemberSchema], default: [] },
  },
  { timestamps: true }
);

// The id of a member entry. The user may or may not have been populated,
// so check for the populated document first.
export function memberId(member) {
  return member.user && member.user._id ? member.user._id : member.user;
}

// Is this user part of the squad?
squadSchema.methods.hasMember = function hasMember(userId) {
  return this.members.some((member) => String(memberId(member)) === String(userId));
};

// The role of this user inside the squad ('owner' or 'member').
squadSchema.methods.roleOf = function roleOf(userId) {
  const member = this.members.find((entry) => String(memberId(entry)) === String(userId));
  return member ? member.role : null;
};

squadSchema.methods.addMember = async function addMember(userId, role = 'member') {
  if (this.hasMember(userId)) return;
  this.members.push({ user: userId, role, joinedAt: new Date() });
  await this.save();
};

squadSchema.methods.removeMember = async function removeMember(userId) {
  this.members = this.members.filter((member) => String(memberId(member)) !== String(userId));
  await this.save();
};

squadSchema.methods.checkPassword = function checkPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

export default mongoose.model('Squad', squadSchema);
