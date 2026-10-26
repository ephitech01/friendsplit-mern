import { formatMoney, getCurrency } from './currency.js';

// Every amount in this file is an integer in MINOR UNITS (2500 = 25.00).

function addTo(map, key, amount) {
  // Always use the id as a string, so the lookup later finds it.
  const id = String(key);
  map.set(id, (map.get(id) || 0) + amount);
}

/**
 * Split `totalMinor` between `participantIds` as evenly as possible.
 * The leftover minor units are handed out one each, starting from the first person.
 */
export function splitEvenly(totalMinor, participantIds) {
  const shares = {};
  const roundedUp = [];

  if (participantIds.length === 0) {
    return { shares, roundedUp };
  }

  const baseShare = Math.floor(totalMinor / participantIds.length);
  const leftoverMinor = totalMinor - baseShare * participantIds.length;

  participantIds.forEach((participantId, index) => {
    const extra = index < leftoverMinor ? 1 : 0;
    shares[participantId] = baseShare + extra;
    if (extra === 1) {
      roundedUp.push(participantId);
    }
  });

  return { shares, roundedUp };
}

/**
 * Work out who owes what, and the fewest transfers that settle everyone.
 * This mirrors the original FriendSplit behaviour.
 */
export function computeBill(bill) {
  const currency = getCurrency(bill.currency);
  const participants = bill.participants || [];

  const participantNames = new Map(participants.map((p) => [String(p.user), p.name]));
  const nameOf = (participantId) => participantNames.get(String(participantId)) || 'Unknown';
  const attendedIds = new Set(
    participants.filter((p) => p.attended).map((p) => String(p.user))
  );

  const personalTotals = new Map();
  const sharedTotals = new Map();
  const roundedUpCounts = new Map();
  const breakdown = [];
  const roundingNotes = [];
  const warnings = [];

  let billTotal = 0;
  let unallocatedTotal = 0;

  for (const item of bill.items || []) {
    const perPerson = {};
    let lineTotal = 0;

    if (item.type === 'individual') {
      const presentOrders = (item.orderBy || []).filter(
        (order) => order.quantity > 0 && attendedIds.has(String(order.participant))
      );
      const absentOrders = (item.orderBy || []).filter(
        (order) => order.quantity > 0 && !attendedIds.has(String(order.participant))
      );

      for (const order of absentOrders) {
        warnings.push({
          code: 'absent-participant-skipped',
          message: `"${item.name}" was not charged to ${nameOf(order.participant)} because they were not at the outing.`,
        });
      }

      const orderedUnits = presentOrders.reduce((sum, order) => sum + order.quantity, 0);
      if (orderedUnits !== item.quantity) {
        warnings.push({
          code: 'quantity-mismatch',
          message: `"${item.name}" lists ${orderedUnits} unit(s) but the line total says ${item.quantity}.`,
        });
      }

      for (const order of presentOrders) {
        const amount = Math.round(order.quantity * item.unitPrice);
        if (amount === 0) continue;
        lineTotal += amount;
        perPerson[order.participant] = (perPerson[order.participant] || 0) + amount;
        addTo(personalTotals, order.participant, amount);
      }
    } else {
      const presentIds = (item.sharedWith || []).filter((id) => attendedIds.has(String(id)));
      const absentIds = (item.sharedWith || []).filter((id) => !attendedIds.has(String(id)));

      for (const id of absentIds) {
        warnings.push({
          code: 'absent-participant-skipped',
          message: `"${item.name}" was not shared with ${nameOf(id)} because they were not at the outing.`,
        });
      }

      lineTotal = Math.round(item.quantity * item.unitPrice);

      if (presentIds.length === 0) {
        unallocatedTotal += lineTotal;
        warnings.push({
          code: 'unallocated-shared-expense',
          message: `"${item.name}" has no attendees left, so ${formatMoney(lineTotal, bill.currency)} is not charged to anyone.`,
        });
      } else {
        const { shares, roundedUp } = splitEvenly(lineTotal, presentIds);

        for (const [participantId, amount] of Object.entries(shares)) {
          perPerson[participantId] = amount;
          addTo(sharedTotals, participantId, amount);
        }
        for (const participantId of roundedUp) {
          addTo(roundedUpCounts, participantId, 1);
        }

        if (roundedUp.length > 0) {
          roundingNotes.push(
            `"${item.name}" ${formatMoney(lineTotal, bill.currency)} split between ${presentIds.length} ` +
              `people gave ${roundedUp.length} extra ${currency.minorUnitName}(s) to ${roundedUp.map(nameOf).join(', ')}.`
          );
        }
      }
    }

    billTotal += lineTotal;
    breakdown.push({
      itemId: item._id,
      name: item.name,
      type: item.type,
      subtotal: lineTotal,
      perPerson,
    });
  }

  // Recorded payments: the money that actually changed hands at the table.
  const paidByParticipant = new Map();
  let recordedPaid = 0;

  for (const payment of bill.payments || []) {
    recordedPaid += payment.amount;
    addTo(paidByParticipant, String(payment.participant), payment.amount);
  }

  const difference = billTotal - recordedPaid;
  const holderId =
    bill.remainderHolder && participants.some((p) => String(p.user) === String(bill.remainderHolder))
      ? bill.remainderHolder
      : null;
  const remainderAdjustment = holderId ? difference : 0;

  const summaries = participants.map((participant) => {
    const id = String(participant.user);
    const personal = personalTotals.get(id) || 0;
    const shared = sharedTotals.get(id) || 0;
    const adjustment = id === String(holderId) ? remainderAdjustment : 0;
    const responsibility = personal + shared;
    const paid = (paidByParticipant.get(id) || 0) + adjustment;

    return {
      participant: participant.user,
      name: participant.name,
      attended: participant.attended,
      personal,
      shared,
      adjustment,
      responsibility,
      paid,
      // Positive net means this person is owed money, negative means they owe.
      net: paid - responsibility,
      roundedUp: roundedUpCounts.get(id) || 0,
    };
  });

  if (difference !== 0) {
    warnings.push({
      code: 'unreconciled',
      message:
        difference > 0
          ? `Recorded payments are ${formatMoney(difference, bill.currency)} short of the bill total.`
          : `Recorded payments are ${formatMoney(-difference, bill.currency)} more than the bill total.`,
    });
    if (!holderId) {
      warnings.push({
        code: 'unattributed-remainder',
        message: 'Pick who covers the outstanding remainder so every balance settles.',
      });
    }
  }

  return {
    billTotal,
    recordedPaid,
    effectivePaid: recordedPaid + remainderAdjustment,
    difference,
    reconciled: difference === 0,
    holderId,
    residual: summaries.reduce((sum, summary) => sum + summary.net, 0),
    totalResponsibility: summaries.reduce((sum, summary) => sum + summary.responsibility, 0),
    unallocated: unallocatedTotal,
    summaries,
    breakdown,
    roundingNotes,
    warnings,
    transfers: buildTransfers(summaries),
  };
}

/**
 * Greedy two-pointer pass. Produces the smallest practical number of transfers
 * that brings every balance to zero.
 */
export function buildTransfers(summaries) {
  const creditors = summaries
    .filter((summary) => summary.net > 0)
    .map((summary) => ({ participant: summary.participant, amount: summary.net }))
    .sort((a, b) => b.amount - a.amount || String(a.participant).localeCompare(String(b.participant)));

  const debtors = summaries
    .filter((summary) => summary.net < 0)
    .map((summary) => ({ participant: summary.participant, amount: -summary.net }))
    .sort((a, b) => b.amount - a.amount || String(a.participant).localeCompare(String(b.participant)));

  const transfers = [];
  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const amount = Math.min(creditor.amount, debtor.amount);

    if (amount > 0) {
      transfers.push({ from: debtor.participant, to: creditor.participant, amount });
    }

    creditor.amount -= amount;
    debtor.amount -= amount;
    if (creditor.amount === 0) creditorIndex += 1;
    if (debtor.amount === 0) debtorIndex += 1;
  }

  return transfers;
}

// A transfer is identified by who pays whom and for how much, so a re-computed
// transfer keeps the "paid" status it already had.
export function transferKey(transfer) {
  return `${transfer.from}>${transfer.to}@${transfer.amount}`;
}

/**
 * Match the freshly computed transfers against the ones already saved, so each
 * transfer keeps its id and whether it has been paid.
 */
export function recomputeTransfers(bill, computedSummary) {
  const savedTransfers = new Map();
  for (const transfer of bill.transfers || []) {
    savedTransfers.set(transferKey(transfer), transfer);
  }

  return computedSummary.transfers.map((transfer) => {
    const previous = savedTransfers.get(transferKey(transfer));
    return {
      id: previous ? previous._id : null,
      from: transfer.from,
      to: transfer.to,
      amount: transfer.amount,
      status: previous ? previous.status : 'pending',
      paidAt: previous ? previous.paidAt : null,
    };
  });
}
