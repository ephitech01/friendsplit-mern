import { computeBill } from './settlement.js';

// "2026-10-23" -> "2026-10"
function monthKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

// "2026-10-23" -> "Friday, 23 October 2026"
function dayKey(date) {
  return date.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function isoDay(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// A running total for one person across a set of bills.
function emptyPersonTotal(name) {
  return { name, responsibility: 0, paid: 0, net: 0 };
}

/**
 * Group a squad's bills by month and then by day, and work out how much each
 * person spent and is owed over each period.
 */
export function buildHistory(bills) {
  const months = [];
  const monthIndex = new Map();

  for (const bill of bills) {
    const date = new Date(bill.date);
    const monthKeyValue = monthKey(date);

    if (!monthIndex.has(monthKeyValue)) {
      const month = {
        month: monthKeyValue,
        label: date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }),
        billCount: 0,
        totalSpent: 0,
        days: [],
        people: {},
      };
      monthIndex.set(monthKeyValue, month);
      months.push(month);
    }

    const month = monthIndex.get(monthKeyValue);
    const summary = computeBill(bill);
    // The saved transfers carry whether they have been paid.
    const savedTransfers = bill.transfers || [];
    const settled = savedTransfers.length > 0 && savedTransfers.every((t) => t.status === 'paid');

    const dayKeyValue = isoDay(date);
    let day = month.days.find((entry) => entry.iso === dayKeyValue);
    if (!day) {
      day = {
        iso: dayKeyValue,
        label: dayKey(date),
        billCount: 0,
        totalSpent: 0,
        bills: [],
        people: {},
      };
      month.days.push(day);
    }

    const billEntry = {
      id: bill._id,
      title: bill.title,
      currency: bill.currency,
      date: bill.date,
      total: summary.billTotal,
      recordedPaid: summary.recordedPaid,
      settled,
      transferCount: summary.transfers.length,
    };

    day.bills.push(billEntry);
    day.billCount += 1;
    day.totalSpent += summary.billTotal;
    month.billCount += 1;
    month.totalSpent += summary.billTotal;

    for (const participant of summary.summaries) {
      const id = String(participant.participant);

      if (!month.people[id]) month.people[id] = emptyPersonTotal(participant.name);
      month.people[id].responsibility += participant.responsibility;
      month.people[id].paid += participant.paid;
      month.people[id].net += participant.net;

      if (!day.people[id]) day.people[id] = emptyPersonTotal(participant.name);
      day.people[id].responsibility += participant.responsibility;
      day.people[id].paid += participant.paid;
      day.people[id].net += participant.net;
    }
  }

  for (const month of months) {
    month.days.sort((a, b) => (a.iso < b.iso ? 1 : -1));
    month.people = sortPeople(month.people);
    for (const day of month.days) {
      day.people = sortPeople(day.people);
    }
  }

  months.sort((a, b) => (a.month < b.month ? 1 : -1));
  return months;
}

function sortPeople(people) {
  return Object.entries(people)
    .map(([id, total]) => ({ id, ...total }))
    .sort((a, b) => b.responsibility - a.responsibility || a.name.localeCompare(b.name));
}
