import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CADENCE_MULTIPLIER,
  computeNextExpected,
  detect,
  detectCadence,
  hasStableAmounts,
  isZombie,
  latestTransactionDate,
} from './detect';
import { parse } from './parse';
import type { Transaction } from './types';

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function tx(date: string, description: string, amountCents: number): Transaction {
  return { date, description, amountCents };
}

/** Charges at `start` plus cumulative gaps. */
function series(description: string, start: string, gaps: number[], amounts: number | number[]): Transaction[] {
  const dates = [start];
  for (const g of gaps) dates.push(addDays(dates[dates.length - 1], g));
  return dates.map((d, i) => tx(d, description, Array.isArray(amounts) ? amounts[i] : amounts));
}

const monthly = (desc: string, cents: number, start = '2025-01-15', n = 4): Transaction[] =>
  series(desc, start, Array<number>(n - 1).fill(30), cents);

describe('detect: cadences', () => {
  it('detects monthly with 3 charges', () => {
    const subs = detect(monthly('STREAMLY PLUS', 999, '2025-01-15', 3));
    expect(subs).toHaveLength(1);
    expect(subs[0].cadence).toBe('monthly');
    expect(subs[0].merchant).toBe('Streamly Plus');
    expect(subs[0].id).toBe('streamly-plus');
  });

  it('detects monthly with 2-4 day jitter', () => {
    const subs = detect(series('STREAMLY PLUS', '2025-01-15', [28, 33, 27, 34], 999));
    expect(subs).toHaveLength(1);
    expect(subs[0].cadence).toBe('monthly');
  });

  it('detects weekly with 4 charges', () => {
    const subs = detect(series('MEAL BOX', '2025-01-01', [7, 7, 7], 6495));
    expect(subs).toHaveLength(1);
    expect(subs[0].cadence).toBe('weekly');
  });

  it('detects quarterly with 2 charges', () => {
    const subs = detect(series('COFFEE CLUB', '2025-01-01', [91], 4500));
    expect(subs).toHaveLength(1);
    expect(subs[0].cadence).toBe('quarterly');
  });

  it('detects annual with 2 charges', () => {
    const subs = detect(series('SHIELD VPN', '2024-03-01', [365], 8999));
    expect(subs).toHaveLength(1);
    expect(subs[0].cadence).toBe('annual');
  });

  it('does not detect below-minimum charge counts', () => {
    expect(detect(monthly('STREAMLY PLUS', 999, '2025-01-15', 2))).toEqual([]);
    expect(detect(series('MEAL BOX', '2025-01-01', [7, 7], 6495))).toEqual([]);
  });

  it('ignores a one-off purchase and irregular gaps', () => {
    expect(detect([tx('2025-01-10', 'CONCERT TIX', 8000)])).toEqual([]);
    expect(detect(series('RANDOM SHOP', '2025-01-01', [3, 50, 12, 90], 1500))).toEqual([]);
  });

  it('detectCadence returns null for fewer than two charges', () => {
    expect(detectCadence([tx('2025-01-01', 'X', 100)])).toBeNull();
  });
});

describe('detect: amounts', () => {
  it('omits variable bills', () => {
    const txs = series('VOIDLIGHT ELECTRIC', '2025-01-05', [30, 30, 30], [6200, 14800, 9000, 11000]);
    expect(detect(txs)).toEqual([]);
    expect(hasStableAmounts(txs)).toBe(false);
  });

  it('keeps a subscription with a price-creep step change', () => {
    const txs = series('CRYPTFLIX', '2025-01-01', [30, 30, 30, 30, 30, 30], [1549, 1549, 1549, 1549, 1799, 1799, 1799]);
    const subs = detect(txs);
    expect(subs).toHaveLength(1);
    expect(subs[0].currentCents).toBe(1799);
    expect(subs[0].signals).toEqual([
      { kind: 'price-creep', fromCents: 1549, toCents: 1799, since: txs[4].date },
    ]);
  });

  it('ignores credits', () => {
    const txs = [...monthly('PAYROLL', -250000), tx('2025-01-20', 'REFUND STORE', -500)];
    expect(detect(txs)).toEqual([]);
  });

  it('computes current, annualized and lifetime cents per cadence', () => {
    const cases: Array<[string, number[], number]> = [
      ['weekly', [7, 7, 7], 1000],
      ['monthly', [30, 30], 1000],
      ['quarterly', [91], 1000],
      ['annual', [365], 1000],
    ];
    for (const [cadence, gaps, cents] of cases) {
      const subs = detect(series('SOME SERVICE', '2024-01-01', gaps, cents));
      expect(subs).toHaveLength(1);
      const [s] = subs;
      expect(s.cadence).toBe(cadence);
      expect(s.currentCents).toBe(cents);
      expect(s.annualizedCents).toBe(cents * CADENCE_MULTIPLIER[s.cadence]);
      expect(s.lifetimeCents).toBe(cents * (gaps.length + 1));
      expect(s.lastCharged).toBe(s.occurrences[s.occurrences.length - 1].date);
    }
  });
});

describe('detect: active state', () => {
  it('marks a stopped weekly sub inactive when later transactions exist', () => {
    const txs = [...series('MEAL BOX', '2025-01-01', [7, 7, 7], 6495), tx('2025-06-01', 'HARDWARE STORE', 2500)];
    const subs = detect(txs);
    expect(subs).toHaveLength(1);
    expect(subs[0].active).toBe(false);
    expect(isZombie(subs[0])).toBe(false);
  });

  it('marks a recent monthly sub active', () => {
    const subs = detect(monthly('STREAMLY PLUS', 999));
    expect(subs[0].active).toBe(true);
    expect(isZombie(subs[0])).toBe(true);
  });

  it('does not count essentials as zombies', () => {
    const subs = detect(monthly('OSSUARY APARTMENTS RENT', 185000));
    expect(subs[0].category).toBe('housing');
    expect(isZombie(subs[0])).toBe(false);
  });
});

describe('detect: grouping and signals', () => {
  it('groups descriptions that normalize to the same merchant', () => {
    const txs = [
      tx('2025-01-10', 'CRYPTFLIX*1234 LOS GATOS CA', 1549),
      tx('2025-02-09', 'CRYPTFLIX*9876 LOS GATOS CA', 1549),
      tx('2025-03-11', 'CRYPTFLIX.COM 0391', 1549),
    ];
    const subs = detect(txs);
    expect(subs).toHaveLength(1);
    expect(subs[0].merchant).toBe('Cryptflix');
    expect(subs[0].occurrences).toHaveLength(3);
  });

  it('adds doppelganger signals between active non-essential same-category subs', () => {
    const subs = detect([
      ...monthly('BANSHEE MUSIC PREMIUM', 1199),
      ...monthly('HOWL RADIO PLUS', 1099),
    ]);
    expect(subs).toHaveLength(2);
    const banshee = subs.find((s) => s.merchant === 'Banshee Music Premium');
    expect(banshee?.signals).toEqual([
      { kind: 'doppelganger', category: 'music', others: ['Howl Radio Plus'] },
    ]);
  });

  it('does not attach doppelgangers to inactive subs', () => {
    const old = series('TIDAL MUSIC', '2024-01-01', [30, 30, 30], 999);
    const subs = detect([...old, ...monthly('BANSHEE MUSIC PREMIUM', 1199, '2025-01-15')]);
    expect(subs).toHaveLength(2);
    for (const s of subs) expect(s.signals.filter((x) => x.kind === 'doppelganger')).toEqual([]);
  });

  it('does not create doppelgangers between essentials', () => {
    const subs = detect([...monthly('CITY RENT', 100000), ...monthly('OTHER RENT', 90000)]);
    expect(subs).toHaveLength(2);
    for (const s of subs) expect(s.signals).toEqual([]);
  });

  it('sorts by annualizedCents descending', () => {
    const subs = detect([
      ...monthly('SMALL SERVICE', 500),
      ...monthly('BIG SERVICE', 5000),
      ...series('MID SERVICE', '2025-01-01', [91], 10000),
    ]);
    const annualized = subs.map((s) => s.annualizedCents);
    expect(annualized).toEqual([...annualized].sort((a, b) => b - a));
    expect(subs[0].merchant).toBe('Big Service');
  });
});

describe('helpers', () => {
  it('computeNextExpected clamps month ends', () => {
    expect(computeNextExpected('2025-01-31', 'monthly')).toBe('2025-02-28');
    expect(computeNextExpected('2024-01-31', 'monthly')).toBe('2024-02-29');
    expect(computeNextExpected('2025-11-30', 'quarterly')).toBe('2026-02-28');
  });

  it('computeNextExpected handles annual and weekly', () => {
    expect(computeNextExpected('2024-02-29', 'annual')).toBe('2025-02-28');
    expect(computeNextExpected('2025-03-01', 'annual')).toBe('2026-03-01');
    expect(computeNextExpected('2025-12-28', 'weekly')).toBe('2026-01-04');
  });

  it('latestTransactionDate finds the max date or null', () => {
    expect(latestTransactionDate([])).toBeNull();
    expect(latestTransactionDate([tx('2025-01-02', 'A', 1), tx('2025-03-01', 'B', 1)])).toBe('2025-03-01');
  });
});

describe('sample-transactions.csv fixture', () => {
  const csv = readFileSync(resolve(process.cwd(), 'demo/sample-transactions.csv'), 'utf8');
  const subs = detect(parse(csv).transactions);
  const zombies = subs.filter(isZombie);
  const byName = (name: string) => subs.find((s) => s.merchant === name);

  const expected = [
    ['Ghoulgym Membership', 'monthly', 3999, 47988],
    ['Grimoire Ai Pro', 'monthly', 2000, 24000],
    ['Spectral Photo Editor', 'monthly', 1999, 23988],
    ['Cryptflix', 'monthly', 1799, 21588],
    ['Cauldron Coffee Club Qtrly', 'quarterly', 4500, 18000],
    ['Banshee Music Premium', 'monthly', 1199, 14388],
    ['Howl Radio Plus', 'monthly', 1099, 13188],
    ['Phantom Cloud 2tb Storage', 'monthly', 999, 11988],
    ['Witchcraft Vpn Annual', 'annual', 8999, 8999],
    ['Hollow News Digital', 'monthly', 499, 5988],
  ] as const;

  it('detects exactly the 10 expected zombies', () => {
    expect(zombies.map((z) => [z.merchant, z.cadence, z.currentCents, z.annualizedCents])).toEqual(
      expected.map((e) => [...e]),
    );
    expect(zombies.reduce((sum, z) => sum + z.annualizedCents, 0)).toBe(190115);
  });

  it('emits the expected signals', () => {
    const kinds = (n: string) => byName(n)?.signals.map((s) => s.kind);
    expect(kinds('Spectral Photo Editor')).toEqual(['trial-conversion']);
    expect(kinds('Cryptflix')).toEqual(['price-creep']);
    expect(kinds('Banshee Music Premium')).toEqual(['doppelganger']);
    expect(kinds('Howl Radio Plus')).toEqual(['doppelganger']);
    expect(kinds('Witchcraft Vpn Annual')).toEqual(['annual-ambush']);
    for (const n of [
      'Ghoulgym Membership',
      'Grimoire Ai Pro',
      'Cauldron Coffee Club Qtrly',
      'Phantom Cloud 2tb Storage',
      'Hollow News Digital',
    ]) {
      expect(byName(n)?.signals).toEqual([]);
    }
  });

  it('emits the expected signal values', () => {
    expect(byName('Spectral Photo Editor')?.signals[0]).toEqual({
      kind: 'trial-conversion',
      trialDate: '2026-07-05',
    });
    const creep = byName('Cryptflix')?.signals[0];
    expect(creep).toMatchObject({ kind: 'price-creep', fromCents: 1549, toCents: 1799 });
    expect(creep && creep.kind === 'price-creep' ? creep.since.slice(0, 7) : '').toBe('2026-04');
    expect(byName('Banshee Music Premium')?.signals[0]).toEqual({
      kind: 'doppelganger',
      category: 'music',
      others: ['Howl Radio Plus'],
    });
    expect(byName('Howl Radio Plus')?.signals[0]).toEqual({
      kind: 'doppelganger',
      category: 'music',
      others: ['Banshee Music Premium'],
    });
    const ambush = byName('Witchcraft Vpn Annual')?.signals[0];
    expect(ambush && ambush.kind === 'annual-ambush' ? ambush.renewsOn.slice(0, 7) : '').toBe('2026-12');
  });

  it('finds one inactive sub and one essential', () => {
    const inactive = subs.filter((s) => !s.active);
    expect(inactive).toHaveLength(1);
    expect(inactive[0]).toMatchObject({
      merchant: 'Mummy Meal Kit',
      cadence: 'weekly',
      currentCents: 6495,
      lifetimeCents: 84435,
    });
    expect(inactive[0].occurrences).toHaveLength(13);

    const essentials = subs.filter((s) => s.category === 'housing');
    expect(essentials).toHaveLength(1);
    expect(essentials[0]).toMatchObject({ merchant: 'Ossuary Apartments Rent', currentCents: 185000 });
    expect(subs).toHaveLength(12);
  });

  it('does not detect non-subscriptions', () => {
    const names = subs.map((s) => s.merchant);
    for (const n of [
      'Moonlight Market',
      'Voidlight Electric',
      'Pumpkin Patch Fuel',
      'Bat-Bazaar Order',
      'Costume Corner',
      'Candlelight Concert Tix',
      'Payroll Deposit Cryptkeeper Inc',
    ]) {
      expect(names).not.toContain(n);
    }
  });
});
