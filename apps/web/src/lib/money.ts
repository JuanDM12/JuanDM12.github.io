import Decimal from 'decimal.js';

export const D = (v: Decimal.Value | null | undefined) => new Decimal(v ?? 0);

export function toMoney(v: Decimal.Value) {
  return D(v).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toMoneyStr(v: Decimal.Value) {
  return toMoney(v).toFixed(2);
}

export function toRate(v: Decimal.Value) {
  return D(v); // keep precision for rates
}

export function sum(values: Decimal.Value[]) {
  return values.reduce<Decimal>((acc, v) => acc.plus(D(v)), new Decimal(0));
}

export function clampMoney(v: Decimal.Value) {
  const m = toMoney(v);
  return m.isNegative() ? new Decimal(0) : m;
}

export function formatMoney(amount: Decimal.Value, currency: string, locale = 'es-CO') {
  const n = toMoney(amount).toNumber();
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 2 }).format(n);
  } catch {
    return currency + ' ' + toMoney(amount).toFixed(2);
  }
}