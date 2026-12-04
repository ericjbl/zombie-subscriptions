import type { Cadence } from '../engine/types';

const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** Formats integer cents as dollars. The only place cents become decimals. */
export function formatCents(cents: number): string {
  return USD.format(cents / 100);
}

const CADENCE_LABEL: Record<Cadence, string> = {
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  annual: 'year',
};

export function cadenceUnit(cadence: Cadence): string {
  return CADENCE_LABEL[cadence];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2026-04-12` -> `Apr 12, 2026`. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${d}, ${y}` : iso;
}

/** `2025-03-01` -> `Mar 2025`. */
export function formatMonth(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return MONTHS[m - 1] ? `${MONTHS[m - 1]} ${y}` : iso;
}
