import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  addDays,
  expandSpec,
  merchantNameArbitrary,
  recurringScenarioArbitrary,
  recurringSpecArbitrary,
  shuffledArbitrary,
  uniqueMerchantsArbitrary,
  isoDateArbitrary,
} from '../test/arbitraries';
import { detect } from './detect';
import { normalize } from './normalize';
import type { Cadence, Transaction } from './types';

const RUNS = { numRuns: 100 };

/** Independent of the engine's own table. */
const PERIODS_PER_YEAR: Record<Cadence, number> = { weekly: 52, monthly: 12, quarterly: 4, annual: 1 };

describe('property 9: same-merchant grouping', () => {
  it('descriptions that normalize to one merchant produce one subscription', () => {
    const decorate = [
      (m: string) => m.toUpperCase(),
      (m: string) => `${m.toUpperCase()}*8842 LOS GATOS CA`,
      (m: string) => `${m.toLowerCase()}.com`,
      (m: string) => `${m} #77`,
    ];
    fc.assert(
      fc.property(
        merchantNameArbitrary,
        recurringSpecArbitrary('X', 'monthly'),
        fc.array(fc.integer({ min: 0, max: decorate.length - 1 }), { minLength: 12, maxLength: 12 }),
        (merchant, spec, picks) => {
          const txs = expandSpec({ ...spec, merchant }, (m, i) => decorate[picks[i]](m));
          const subs = detect(txs);
          expect(subs).toHaveLength(1);
          expect(subs[0].merchant).toBe(normalize(merchant));
          expect(subs[0].occurrences).toHaveLength(txs.length);
        },
      ),
      RUNS,
    );
  });
});

describe('property 10: detection order invariance', () => {
  it('shuffling rows never changes the result', () => {
    fc.assert(
      fc.property(
        recurringScenarioArbitrary.chain(({ transactions }) =>
          shuffledArbitrary(transactions).map((shuffled) => ({ transactions, shuffled })),
        ),
        ({ transactions, shuffled }) => {
          expect(detect(shuffled)).toEqual(detect(transactions));
        },
      ),
      RUNS,
    );
  });
});

describe('property 11: no false positives from one-off purchases', () => {
  it('merchants that appear once never produce a subscription', () => {
    fc.assert(
      fc.property(
        uniqueMerchantsArbitrary(0, 20).chain((names) =>
          fc
            .array(fc.tuple(isoDateArbitrary, fc.integer({ min: 1, max: 100_000 })), {
              minLength: names.length,
              maxLength: names.length,
            })
            .map((rest) =>
              names.map(
                (name, i): Transaction => ({
                  date: rest[i][0],
                  description: name.toUpperCase(),
                  amountCents: rest[i][1],
                }),
              ),
            ),
        ),
        (txs) => {
          expect(detect(txs)).toEqual([]);
        },
      ),
      RUNS,
    );
  });
});

describe('property 12: monthly cadence detection', () => {
  it('3 or more charges 28-32 days apart are monthly', () => {
    fc.assert(
      fc.property(merchantNameArbitrary, recurringSpecArbitrary('X', 'monthly'), (merchant, spec) => {
        const subs = detect(expandSpec({ ...spec, merchant }));
        expect(subs).toHaveLength(1);
        expect(subs[0].cadence).toBe('monthly');
      }),
      RUNS,
    );
  });
});

describe('property 13: variable bills are never flagged', () => {
  it('amounts that swing by more than 15% produce no subscription', () => {
    fc.assert(
      fc.property(
        merchantNameArbitrary,
        recurringSpecArbitrary('X', 'monthly'),
        fc.integer({ min: 1000, max: 40_000 }),
        fc.integer({ min: 140, max: 300 }),
        (merchant, spec, base, highPercent) => {
          const txs = expandSpec({ ...spec, merchant }).map((t, i) => ({
            ...t,
            amountCents: i % 2 === 0 ? base : Math.round((base * highPercent) / 100),
          }));
          expect(detect(txs)).toEqual([]);
        },
      ),
      RUNS,
    );
  });
});

describe('subscription invariants', () => {
  const scenarios = recurringScenarioArbitrary.map(({ specs, transactions }) => ({
    specs,
    subs: detect(transactions),
  }));

  it('property 14: annualized cost equals current charge times the cadence multiplier', () => {
    fc.assert(
      fc.property(scenarios, ({ subs }) => {
        for (const s of subs) {
          expect(Math.abs(s.annualizedCents - s.currentCents * PERIODS_PER_YEAR[s.cadence])).toBeLessThanOrEqual(1);
        }
      }),
      RUNS,
    );
  });

  it('property 15: lifetime cost equals the sum of occurrences', () => {
    fc.assert(
      fc.property(scenarios, ({ subs }) => {
        for (const s of subs) {
          expect(s.lifetimeCents).toBe(s.occurrences.reduce((sum, t) => sum + t.amountCents, 0));
        }
      }),
      RUNS,
    );
  });

  it('property 16: each signal kind appears at most once', () => {
    // Add a second music-like merchant pair and a price step so signals actually fire.
    const withSignals = fc
      .tuple(recurringScenarioArbitrary, fc.integer({ min: 1, max: 500 }))
      .map(([{ transactions }, bump]) => {
        const last = transactions[transactions.length - 1];
        const extra: Transaction = { ...last, date: addDays(last.date, 1), amountCents: last.amountCents + bump };
        return detect([...transactions, extra]);
      });
    fc.assert(
      fc.property(fc.oneof(scenarios.map((s) => s.subs), withSignals), (subs) => {
        for (const s of subs) {
          const kinds = s.signals.map((sig) => sig.kind);
          expect(new Set(kinds).size).toBe(kinds.length);
        }
      }),
      RUNS,
    );
  });

  it('every generated scenario is detected with the generated cadence', () => {
    fc.assert(
      fc.property(scenarios, ({ specs, subs }) => {
        for (const spec of specs) {
          const found = subs.find((s) => s.merchant === normalize(spec.merchant));
          expect(found?.cadence).toBe(spec.cadence);
        }
      }),
      RUNS,
    );
  });
});
