/**
 * Signal detection (price creep, trial conversion, annual ambush).
 * Pure TypeScript: no React or DOM imports.
 * Doppelgänger detection lives in detect.ts because it needs all subscriptions.
 */
import type { Cadence, Signal, Transaction } from './types';

const MS_PER_DAY = 86_400_000;

function parseIsoUtc(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/** Whole days from `a` to `b` (positive when `b` is later). ISO dates, UTC math. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseIsoUtc(b) - parseIsoUtc(a)) / MS_PER_DAY);
}

function sortByDate(occurrences: readonly Transaction[]): Transaction[] {
  return [...occurrences].sort((x, y) =>
    x.date < y.date ? -1 : x.date > y.date ? 1 : x.amountCents - y.amountCents,
  );
}

/** Twice the median, so the result stays an integer for even-length inputs. */
function doubleMedian(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid] * 2 : sorted[mid - 1] + sorted[mid];
}

/** True when `amount` <= 20% of the median (integer-only comparison). */
function isTrialSized(amountCents: number, medianTimes2: number): boolean {
  return amountCents * 10 <= medianTimes2;
}

export function detectPriceCreep(occurrences: readonly Transaction[]): Signal | null {
  if (occurrences.length < 2) return null;
  const sorted = sortByDate(occurrences);
  const first = sorted[0].amountCents;
  const last = sorted[sorted.length - 1].amountCents;
  if (last <= first) return null;
  const increased = sorted.find((t) => t.amountCents > first);
  if (!increased) return null;
  return { kind: 'price-creep', fromCents: first, toCents: last, since: increased.date };
}

/**
 * Case A: the earliest occurrence is a trial-sized charge (<= 20% of the median
 * of the rest, with at least 2 later charges).
 * Case B: a small charge from a related merchant (`candidates`) dated 0-45 days
 * before the first occurrence. The latest such candidate wins.
 */
export function detectTrialConversion(
  occurrences: readonly Transaction[],
  candidates: readonly Transaction[] = [],
): Signal | null {
  if (occurrences.length === 0) return null;
  const sorted = sortByDate(occurrences);

  if (sorted.length >= 3) {
    const rest = sorted.slice(1).map((t) => t.amountCents);
    if (isTrialSized(sorted[0].amountCents, doubleMedian(rest))) {
      return { kind: 'trial-conversion', trialDate: sorted[0].date };
    }
  }

  const medianTimes2 = doubleMedian(sorted.map((t) => t.amountCents));
  const firstDate = sorted[0].date;
  const matches = candidates
    .filter((c) => {
      const gap = daysBetween(c.date, firstDate);
      return gap >= 0 && gap <= 45 && isTrialSized(c.amountCents, medianTimes2);
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (matches.length === 0) return null;
  return { kind: 'trial-conversion', trialDate: matches[matches.length - 1].date };
}

/** True when two distinct normalized merchant names share their first two words. */
export function isRelatedMerchant(a: string, b: string): boolean {
  const wordsA = a.trim().toLowerCase().split(/\s+/);
  const wordsB = b.trim().toLowerCase().split(/\s+/);
  if (wordsA.join(' ') === wordsB.join(' ')) return false;
  if (wordsA.length < 2 || wordsB.length < 2) return false;
  return wordsA[0] === wordsB[0] && wordsA[1] === wordsB[1];
}

/**
 * Flags an annual subscription whose renewal is 0-30 days after the latest
 * transaction in the file.
 *
 * Req 6.4 says "regardless of cadence", but every monthly/weekly subscription
 * is always due within 30 days, which would flag all of them and contradict
 * demo/EXPECTED.md (only Witchcraft VPN has this signal). So only `annual`
 * cadence qualifies.
 */
export function detectAnnualAmbush(
  nextExpected: string,
  latestTransactionDate: string,
  cadence: Cadence,
): Signal | null {
  if (cadence !== 'annual') return null;
  const days = daysBetween(latestTransactionDate, nextExpected);
  if (days < 0 || days > 30) return null;
  return { kind: 'annual-ambush', renewsOn: nextExpected };
}
