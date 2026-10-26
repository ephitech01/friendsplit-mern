import mongoose, { ObjectId } from 'mongoose';

// IMPORTANT: every money value in this app is stored in MINOR UNITS as an integer.
// 2500 means 25.00 ETB / 25.00 USD. That keeps the split math free of float drift.

const orderLineSchema = new mongoose.Schema(
  {
    participant: { type: ObjectId, required: true },
    quantity: { type: Number, default: 0 },
  },
  { _id: false }
);

const itemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  // 'individual' is charged to whoever ordered it, 'shared' is split between attendees.
  type: { type: String, enum: ['individual', 'shared'], default: 'individual' },
  quantity: { type: Number, default: 1 },
  unitPrice: { type: Number, default: 0 },
  orderBy: { type: [orderLineSchema], default: [] },
  sharedWith: { type: [{ type: ObjectId }], default: [] },
});

const paymentSchema = new mongoose.Schema(
  {
    participant: { type: ObjectId, required: true },
    amount: { type: Number, required: true },
  },
  { _id: false }
);

const transferSchema = new mongoose.Schema({
  from: { type: ObjectId, required: true },
  to: { type: ObjectId, required: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ['pending', 'paid'], default: 'pending' },
  // Set when the person receiving the money confirms it.
  paidAt: { type: Date, default: null },
});

const participantSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, required: true },
    name: { type: String, required: true },
    // People who were not there are never charged.
    attended: { type: Boolean, default: true },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    squad: { type: ObjectId, ref: 'Squad', required: true, index: true },
    title: { type: String, required: true, trim: true },
    currency: { type: String, default: 'ETB' },
    // The day of the outing. Bill history is grouped by this date.
    date: { type: Date, default: Date.now },
    createdBy: { type: ObjectId, ref: 'User', required: true },

    participants: { type: [participantSchema], default: [] },
    items: { type: [itemSchema], default: [] },
    payments: { type: [paymentSchema], default: [] },
    transfers: { type: [transferSchema], default: [] },

    // When the recorded payments do not cover the bill, one person can be
    // nominated to cover the outstanding remainder.
    remainderHolder: { type: ObjectId, default: null },
    confirmed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model('Bill', billSchema);
