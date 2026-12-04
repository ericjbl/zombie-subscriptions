import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  detectAnnualAmbush,
  detectPriceCreep,
  detectTrialConversion,
  isRelatedMerchant,
} from './signals';
import type { Transaction } from './types';

const tx = (date: string, amountCents: number, description = 'X'): Transaction => ({
  date,
  description,
  amountCents,
});

describe('detectPriceCreep', () => {
  const cryptflix = [
    tx('2026-01-10', 1549),
    tx('2026-02-10', 1549),
    tx('2026-03-10', 1549),
    tx('2026-04-10', 1799),
    tx('2026-05-10', 1799),
  ];

  it('reports from/to/since for an increase', () => {
    expect(detectPriceCreep(cryptflix)).toEqual({
      kind: 'price-creep',
      fromCents: 1549,
      toCents: 1799,
      since: '2026-04-10',
    });
  });

  it('is independent of input order', () => {
    expect(detectPriceCreep([...cryptflix].reverse())).toEqual(detectPriceCreep(cryptflix));
  });

  it('returns null for flat or decreasing prices', () => {
    expect(detectPriceCreep([tx('2026-01-01', 999), tx('2026-02-01', 999)])).toBeNull();
    expect(detectPriceCreep([tx('2026-01-01', 1999), tx('2026-02-01', 999)])).toBeNull();
  });

  it('returns null for fewer than two charges', () => {
    expect(detectPriceCreep([tx('2026-01-01', 999)])).toBeNull();
  });
});

describe('detectTrialConversion', () => {
  it('Case A: trial-sized first charge', () => {
    const occ = [
      tx('2026-01-05', 100),
      tx('2026-02-05', 1999),
      tx('2026-03-05', 1999),
      tx('2026-04-05', 1999),
    ];
    expect(detectTrialConversion(occ)).toEqual({
      kind: 'trial-conversion',
      trialDate: '2026-01-05',
    });
  });

  it('Case A: no signal when all charges are equal', () => {
    const occ = [tx('2026-01-05', 1999), tx('2026-02-05', 1999), tx('2026-03-05', 1999)];
    expect(detectTrialConversion(occ)).toBeNull();
  });

  describe('Case B: related-merchant candidate', () => {
    const occ = [tx('2026-08-05', 1999), tx('2026-09-05', 1999), tx('2026-10-05', 1999)];

    it('matches a small charge shortly before the first occurrence', () => {
      expect(detectTrialConversion(occ, [tx('2026-07-05', 100)])).toEqual({
        kind: 'trial-conversion',
        trialDate: '2026-07-05',
      });
    });

    it('ignores a candidate 60 days before', () => {
      expect(detectTrialConversion(occ, [tx('2026-06-06', 100)])).toBeNull();
    });

    it('ignores a full-price candidate', () => {
      expect(detectTrialConversion(occ, [tx('2026-07-05', 1999)])).toBeNull();
    });

    it('counts a zero-cent candidate', () => {
      expect(detectTrialConversion(occ, [tx('2026-07-20', 0)])).toEqual({
        kind: 'trial-conversion',
        trialDate: '2026-07-20',
      });
    });
  });
});

describe('detectAnnualAmbush', () => {
  it('flags an annual renewal within 30 days', () => {
    expect(detectAnnualAmbush('2026-12-14', '2026-11-28', 'annual')).toEqual({
      kind: 'annual-ambush',
      renewsOn: '2026-12-14',
    });
  });

  it('returns null at 31 days', () => {
    expect(detectAnnualAmbush('2026-12-29', '2026-11-28', 'annual')).toBeNull();
  });

  it('returns null when the renewal date is in the past', () => {
    expect(detectAnnualAmbush('2026-11-20', '2026-11-28', 'annual')).toBeNull();
  });

  it('returns null for non-annual cadence', () => {
    expect(detectAnnualAmbush('2026-12-14', '2026-11-28', 'monthly')).toBeNull();
  });
});

describe('isRelatedMerchant', () => {
  it('is true for names sharing the first two words', () => {
    expect(isRelatedMerchant('Spectral Photo Trial', 'Spectral Photo Editor')).toBe(true);
  });

  it('is false for identical names', () => {
    expect(isRelatedMerchant('Spectral Photo', 'Spectral Photo')).toBe(false);
  });

  it('is false when the first two words differ', () => {
    expect(isRelatedMerchant('Spectral Photo Trial', 'Spectral Video Editor')).toBe(false);
  });

  it('is case-insensitive', () => {
    expect(isRelatedMerchant('SPECTRAL photo Trial', 'spectral PHOTO editor')).toBe(true);
  });
});

describe('daysBetween', () => {
  it('counts whole days across a DST boundary', () => {
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
  });

  it('counts a leap day', () => {
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2027-02-28', '2027-03-01')).toBe(1);
  });

  it('is negative when b is earlier', () => {
    expect(daysBetween('2026-01-10', '2026-01-01')).toBe(-9);
  });
});
