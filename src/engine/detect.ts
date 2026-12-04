/**
 * Subscription detection: Transaction[] -> Subscription[].
 * Pure TypeScript: no React or DOM imports.
 *
 * Variable bills (unstable amounts) and irregular merchants are omitted from the
 * result. Recurring essentials are kept; callers separate them with `isEssential`.
 */
import { categorize, isEssential } from './categories';
import { normalize } from './normalize';
import {
  daysBetween,
  detectAnnualAmbush,
  detectPriceCreep,
  detectTrialConversion,
  isRelatedMerchant,
} from './signals';
import type { Cadence, Signal, Subscription, Transaction } from './types';

export const CADENCE_MULTIPLIER: Readonly<Record<Cadence, number>> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  annual: 1,
};

type CadenceRule = {
  cadence: Cadence;
  minCharges: number;
  /** Inclusive median-gap range in days. */
  medianMin: number;
  medianMax: number;
  /** Inclusive per-gap tolerance band in days. */
  bandMin: number;
  bandMax: number;
  /** Nominal period in days, for overdue checks. */
  periodDays: number;
};

const CADENCE_RULES: readonly CadenceRule[] = [
  { cadence: 'weekly', minCharges: 4, medianMin: 5, medianMax: 10, bandMin: 4, bandMax: 13, periodDays: 7 },
  { cadence: 'monthly', minCharges: 3, medianMin: 26, medianMax: 35, bandMin: 22, bandMax: 39, periodDays: 30 },
  { cadence: 'quarterly', minCharges: 2, medianMin: 80, medianMax: 100, bandMin: 70, bandMax: 110, periodDays: 91 },
  { cadence: 'annual', minCharges: 2, medianMin: 350, medianMax: 380, bandMin: 320, bandMax: 410, periodDays: 365 },
];

const SIGNAL_ORDER: readonly Signal['kind'][] = [
  'price-creep',
  'trial-conversion',
  'doppelganger',
  'annual-ambush',
];

function compareTx(a: Transaction, b: Transaction): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.amountCents !== b.amountCents) return a.amountCents - b.amountCents;
  return a.description < b.description ? -1 : a.description > b.description ? 1 : 0;
}

/** Twice the median, so results stay integers. */
function doubleMedian(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] * 2 : sorted[mid - 1] + sorted[mid];
}

function groupByMerchant(transactions: readonly Transaction[]): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const merchant = normalize(tx.description);
    if (merchant === '') continue;
    const list = groups.get(merchant);
    if (list) list.push(tx);
    else groups.set(merchant, [tx]);
  }
  for (const list of groups.values()) list.sort(compareTx);
  return groups;
}

function gapsInDays(sorted: readonly Transaction[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i++) gaps.push(daysBetween(sorted[i - 1].date, sorted[i].date));
  return gaps;
}

export function detectCadence(sorted: readonly Transaction[]): CadenceRule | null {
  const gaps = gapsInDays(sorted);
  if (gaps.length === 0) return null;
  const median2 = doubleMedian(gaps);
  for (const rule of CADENCE_RULES) {
    if (sorted.length < rule.minCharges) continue;
    if (median2 < rule.medianMin * 2 || median2 > rule.medianMax * 2) continue;
    const inBand = gaps.filter((g) => g >= rule.bandMin && g <= rule.bandMax).length;
    if (inBand * 5 >= gaps.length * 4) return rule;
  }
  return null;
}

/** True when every amount is within 15% of the median of `amounts`. */
function withinFifteenPercent(amounts: readonly number[]): boolean {
  const m2 = doubleMedian(amounts);
  return amounts.every((a) => Math.abs(a * 2 - m2) * 100 <= 15 * m2);
}

function splitSegments(sorted: readonly Transaction[]): number[][] {
  const segments: number[][] = [];
  for (const tx of sorted) {
    const current = segments[segments.length - 1];
    const prev = current?.[current.length - 1];
    if (current && prev !== undefined && Math.abs(tx.amountCents - prev) * 50 <= prev) {
      current.push(tx.amountCents);
    } else {
      segments.push([tx.amountCents]);
    }
  }
  return segments;
}

/** Req 5.6: stable amounts, allowing a small number of sustained price changes upward. */
export function hasStableAmounts(sorted: readonly Transaction[]): boolean {
  const amounts = sorted.map((t) => t.amountCents);
  if (withinFifteenPercent(amounts)) return true;
  const segments = splitSegments(sorted);
  if (segments.length > 3 || segments.some((s) => s.length < 2)) return false;
  const medians = segments.map((s) => doubleMedian(s));
  for (let i = 1; i < medians.length; i++) if (medians[i] < medians[i - 1]) return false;
  return segments.every(withinFifteenPercent);
}

function slugify(merchant: string): string {
  return merchant
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isoFromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = total % 12;
  const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return isoFromUtc(Date.UTC(ny, nm, Math.min(d, lastDay)));
}

export function computeNextExpected(lastCharged: string, cadence: Cadence): string {
  switch (cadence) {
    case 'weekly': {
      const [y, m, d] = lastCharged.split('-').map(Number);
      return isoFromUtc(Date.UTC(y, m - 1, d + 7));
    }
    case 'monthly':
      return addMonths(lastCharged, 1);
    case 'quarterly':
      return addMonths(lastCharged, 3);
    case 'annual':
      return addMonths(lastCharged, 12);
  }
}

export function latestTransactionDate(transactions: readonly Transaction[]): string | null {
  let latest: string | null = null;
  for (const t of transactions) if (latest === null || t.date > latest) latest = t.date;
  return latest;
}

type Base = { sub: Subscription; rule: CadenceRule };

function buildBase(merchant: string, sorted: Transaction[], rule: CadenceRule, latest: string): Base {
  const last = sorted[sorted.length - 1];
  const nextExpected = computeNextExpected(last.date, rule.cadence);
  const overdue = daysBetween(nextExpected, latest);
  const category = categorize(merchant);
  return {
    rule,
    sub: {
      id: slugify(merchant),
      merchant,
      category,
      cadence: rule.cadence,
      occurrences: sorted,
      currentCents: last.amountCents,
      annualizedCents: last.amountCents * CADENCE_MULTIPLIER[rule.cadence],
      lifetimeCents: sorted.reduce((sum, t) => sum + t.amountCents, 0),
      lastCharged: last.date,
      nextExpected,
      active: overdue * 2 <= 3 * rule.periodDays,
      signals: [],
    },
  };
}

function sortSignals(signals: Signal[]): Signal[] {
  return [...signals].sort((a, b) => SIGNAL_ORDER.indexOf(a.kind) - SIGNAL_ORDER.indexOf(b.kind));
}

function candidatesFor(
  merchant: string,
  all: ReadonlyMap<string, Transaction[]>,
  subscribed: ReadonlySet<string>,
): Transaction[] {
  const result: Transaction[] = [];
  for (const [other, txs] of all) {
    if (subscribed.has(other) || !isRelatedMerchant(merchant, other)) continue;
    result.push(...txs);
  }
  return result;
}

function addDoppelgangers(subs: Subscription[]): void {
  const byCategory = new Map<string, Subscription[]>();
  for (const s of subs) {
    if (!s.active || isEssential(s.category) || s.category === 'other') continue;
    const list = byCategory.get(s.category);
    if (list) list.push(s);
    else byCategory.set(s.category, [s]);
  }
  for (const [category, members] of byCategory) {
    if (members.length < 2) continue;
    for (const s of members) {
      const others = members
        .filter((o) => o !== s)
        .map((o) => o.merchant)
        .sort();
      s.signals.push({ kind: 'doppelganger', category, others });
    }
  }
}

export function detect(transactions: Transaction[]): Subscription[] {
  const latest = latestTransactionDate(transactions);
  if (latest === null) return [];

  const debitGroups = groupByMerchant(transactions.filter((t) => t.amountCents > 0));
  const candidateGroups = groupByMerchant(transactions.filter((t) => t.amountCents >= 0));

  const bases: Base[] = [];
  for (const [merchant, sorted] of debitGroups) {
    const rule = detectCadence(sorted);
    if (rule === null || !hasStableAmounts(sorted)) continue;
    bases.push(buildBase(merchant, sorted, rule, latest));
  }

  const subscribed = new Set(bases.map((b) => b.sub.merchant));
  for (const { sub } of bases) {
    const found: Array<Signal | null> = [
      detectPriceCreep(sub.occurrences),
      detectTrialConversion(sub.occurrences, candidatesFor(sub.merchant, candidateGroups, subscribed)),
      detectAnnualAmbush(sub.nextExpected, latest, sub.cadence),
    ];
    sub.signals = found.filter((s): s is Signal => s !== null);
  }

  const subs = bases.map((b) => b.sub);
  addDoppelgangers(subs);
  for (const s of subs) s.signals = sortSignals(s.signals);

  return subs.sort(
    (a, b) => b.annualizedCents - a.annualizedCents || (a.merchant < b.merchant ? -1 : a.merchant > b.merchant ? 1 : 0),
  );
}

/** An active, non-essential subscription: counts toward the zombie headline. */
export function isZombie(sub: Subscription): boolean {
  return sub.active && !isEssential(sub.category);
}
