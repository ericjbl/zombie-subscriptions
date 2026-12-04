/**
 * Shared fast-check generators for engine property tests.
 */
import fc from 'fast-check';
import type { Cadence, Transaction } from '../engine/types';

const DAY_MS = 86_400_000;

/** ISO date `YYYY-MM-DD` between 2020-01-01 and 2029-12-31. */
export const isoDateArbitrary: fc.Arbitrary<string> = fc
  .integer({ min: Date.UTC(2020, 0, 1) / DAY_MS, max: Date.UTC(2029, 11, 31) / DAY_MS })
  .map((days) => new Date(days * DAY_MS).toISOString().slice(0, 10));

/** Letters-and-spaces text with no leading, trailing or doubled whitespace. */
export const descriptionArbitrary: fc.Arbitrary<string> = fc
  .array(fc.stringMatching(/^[A-Za-z]{2,10}$/), { minLength: 1, maxLength: 3 })
  .map((words) => words.join(' '));

/** Debit-positive integer cents (1 cent to $10,000.00). */
export const amountCentsArbitrary: fc.Arbitrary<number> = fc.integer({ min: 1, max: 1_000_000 });

export const transactionArbitrary: fc.Arbitrary<Transaction> = fc.record({
  date: isoDateArbitrary,
  description: descriptionArbitrary,
  amountCents: amountCentsArbitrary,
});

/** A clean merchant name: one capitalized letters-only word, 5 to 10 characters. */
export const merchantNameArbitrary: fc.Arbitrary<string> = fc.stringMatching(/^[A-Z][a-z]{4,9}$/);

/** A list of merchant names that stay distinct after normalization. */
export function uniqueMerchantsArbitrary(minLength: number, maxLength: number): fc.Arbitrary<string[]> {
  return fc.uniqueArray(merchantNameArbitrary, {
    minLength,
    maxLength,
    selector: (name) => name.toLowerCase(),
  });
}

/** Arbitrary text that may look like CSV. Used to check that parse never throws. */
export const csvTextArbitrary: fc.Arbitrary<string> = fc.oneof(
  fc.string({ maxLength: 300 }),
  fc.string({ unit: 'binary', maxLength: 200 }),
  fc
    .array(fc.array(fc.string({ maxLength: 15 }), { minLength: 1, maxLength: 5 }), { maxLength: 10 })
    .map((rows) => rows.map((r) => r.join(',')).join('\n')),
  fc
    .array(fc.array(fc.string({ maxLength: 15 }), { minLength: 3, maxLength: 3 }), { maxLength: 10 })
    .map((rows) => ['Date,Description,Amount', ...rows.map((r) => r.join(','))].join('\n')),
);

export type RecurringSpec = {
  merchant: string;
  cadence: Cadence;
  start: string;
  gaps: number[];
  amountCents: number;
};

const GAP_RANGES: Record<Cadence, { gap: [number, number]; count: [number, number] }> = {
  weekly: { gap: [6, 8], count: [4, 10] },
  monthly: { gap: [28, 32], count: [3, 12] },
  quarterly: { gap: [85, 95], count: [2, 5] },
  annual: { gap: [355, 375], count: [2, 4] },
};

export function recurringSpecArbitrary(merchant: string, cadence: Cadence): fc.Arbitrary<RecurringSpec> {
  const { gap, count } = GAP_RANGES[cadence];
  return fc.record({
    merchant: fc.constant(merchant),
    cadence: fc.constant(cadence),
    start: isoDateArbitrary,
    gaps: fc
      .integer({ min: count[0], max: count[1] })
      .chain((n) => fc.array(fc.integer({ min: gap[0], max: gap[1] }), { minLength: n - 1, maxLength: n - 1 })),
    amountCents: fc.integer({ min: 199, max: 50_000 }),
  });
}

export function addDays(iso: string, days: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Expand a spec into its charges. `describe` lets callers vary the raw description. */
export function expandSpec(
  spec: RecurringSpec,
  describe: (merchant: string, index: number) => string = (m) => m.toUpperCase(),
): Transaction[] {
  const txs: Transaction[] = [];
  let date = spec.start;
  for (let i = 0; i <= spec.gaps.length; i++) {
    if (i > 0) date = addDays(date, spec.gaps[i - 1]);
    txs.push({ date, description: describe(spec.merchant, i), amountCents: spec.amountCents });
  }
  return txs;
}

/** Several distinct merchants, each with its own cadence, flattened to transactions. */
export const recurringScenarioArbitrary: fc.Arbitrary<{ specs: RecurringSpec[]; transactions: Transaction[] }> =
  uniqueMerchantsArbitrary(1, 5).chain((merchants) =>
    fc
      .tuple(
        ...merchants.map((m) =>
          fc
            .constantFrom<Cadence>('weekly', 'monthly', 'quarterly', 'annual')
            .chain((cadence) => recurringSpecArbitrary(m, cadence)),
        ),
      )
      .map((specs) => ({ specs, transactions: specs.flatMap((s) => expandSpec(s)) })),
  );

/** Returns `items` in a random order. */
export function shuffledArbitrary<T>(items: readonly T[]): fc.Arbitrary<T[]> {
  return fc
    .array(fc.integer(), { minLength: items.length, maxLength: items.length })
    .map((keys) =>
      items
        .map((item, i) => ({ item, key: keys[i] }))
        .sort((a, b) => a.key - b.key)
        .map((e) => e.item),
    );
}
