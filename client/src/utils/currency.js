// The currencies JemawSplit knows about.
// Keep this table in sync with server/src/utils/currency.js.

export const currencies = {
  ETB: { code: 'ETB', symbol: 'Br', minorUnitDigits: 2, minorUnitName: 'santim' },
};

export function getCurrency(code) {
  return currencies[code] || currencies.ETB;
}

// 2500 minor units -> "Br 25.00"
export function formatMoney(amountMinor, currencyCode) {
  const currency = getCurrency(currencyCode);
  const amount = amountMinor / 10 ** currency.minorUnitDigits;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: currency.minorUnitDigits,
    maximumFractionDigits: currency.minorUnitDigits,
  });
  return `${currency.symbol} ${formatted}`;
}

// "25" typed by a human -> 2500 minor units
export function toMinorUnits(value, currencyCode) {
  const currency = getCurrency(currencyCode);
  const parsed = Number.parseFloat(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.round(parsed * 10 ** currency.minorUnitDigits);
}

// 2500 minor units -> "25" for an input field
export function toMajorUnits(amountMinor, currencyCode) {
  const currency = getCurrency(currencyCode);
  const amount = amountMinor / 10 ** currency.minorUnitDigits;
  return currency.minorUnitDigits === 0 ? String(amount) : amount.toFixed(currency.minorUnitDigits);
}
