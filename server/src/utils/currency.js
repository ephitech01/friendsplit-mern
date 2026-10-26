// The currencies JemawSplit knows about.
// Keep this table in sync with client/src/utils/currency.js.

export const currencies = {
  ETB: { code: 'ETB', symbol: 'Br', minorUnitDigits: 2, minorUnitName: 'santim', locale: 'en-ET' },
};

export function getCurrency(code) {
  return currencies[code] || currencies.ETB;
}

// Turn a minor-unit integer into a readable string, e.g. 2500 -> "Br 25.00".
export function formatMoney(amountMinor, currencyCode) {
  const currency = getCurrency(currencyCode);
  const amount = amountMinor / 10 ** currency.minorUnitDigits;
  const formatted = amount.toLocaleString('en-US', {
    minimumFractionDigits: currency.minorUnitDigits,
    maximumFractionDigits: currency.minorUnitDigits,
  });
  return `${currency.symbol} ${formatted}`;
}
