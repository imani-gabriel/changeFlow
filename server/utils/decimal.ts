import Decimal from 'decimal.js';

// Configuration stricte pour calculs financiers sans perte de précision
Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export function parsePositiveDecimal(value: unknown, fieldName: string): Decimal {
  if (value === null || value === undefined || value === '') {
    throw new Error(`Le champ "${fieldName}" est requis.`);
  }
  const normalized = String(value).trim().replace(/\s+/g, '').replace(',', '.');
  let dec: Decimal;
  try {
    dec = new Decimal(normalized);
  } catch {
    throw new Error(`Le champ "${fieldName}" doit être un nombre valide.`);
  }
  if (!dec.isFinite() || dec.lte(0)) {
    throw new Error(`Le champ "${fieldName}" doit être strictement supérieur à zéro.`);
  }
  return dec;
}

export function formatAmount2(value: Decimal | string | number): string {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function formatRate6(value: Decimal | string | number): string {
  return new Decimal(value).toDecimalPlaces(6, Decimal.ROUND_HALF_UP).toFixed(6);
}

export function computeTargetAmount(
  sourceAmount: Decimal | string | number,
  rate: Decimal | string | number
): string {
  const src = new Decimal(sourceAmount);
  const r = new Decimal(rate);
  return src.times(r).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2);
}

export function normalizeSqlDatetimeInput(input?: string | null): string | null {
  if (!input || !input.trim()) {
    return null;
  }
  const cleaned = input.trim().replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return `${cleaned} 00:00:00`;
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(cleaned)) {
    return `${cleaned}:00`;
  }
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(cleaned)) {
    return cleaned;
  }
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Format de date d'effet invalide.");
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())} ${pad(
    parsed.getHours()
  )}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`;
}
