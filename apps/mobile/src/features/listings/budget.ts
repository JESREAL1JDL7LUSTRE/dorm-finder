export type Budget = { min?: number; max?: number };

function amountLabel(amount: number) {
  return '₱' + amount.toLocaleString('en-PH');
}

export function budgetLabel({ min, max }: Budget) {
  if (min !== undefined && max !== undefined) return amountLabel(min) + '–' + amountLabel(max);
  if (min !== undefined) return 'From ' + amountLabel(min);
  if (max !== undefined) return 'Up to ' + amountLabel(max);
  return 'Any price';
}

export function matchesBudget(rent: number | null, { min, max }: Budget) {
  if (min === undefined && max === undefined) return true;
  return rent !== null && (min === undefined || rent >= min) && (max === undefined || rent <= max);
}

export function parseBudget(minimum: string, maximum: string): Budget {
  const min = parseAmount(minimum);
  const max = parseAmount(maximum);
  if (min !== undefined && max !== undefined && min > max) throw new Error('Maximum must be at least the minimum.');
  return { min, max };
}

function parseAmount(input: string) {
  const value = input.trim();
  if (!value) return undefined;
  const amount = Number(value.replace(/,/g, ''));
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(value) || !Number.isSafeInteger(amount)) {
    throw new Error('Enter whole peso amounts.');
  }
  return amount;
}
