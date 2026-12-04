import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  amountCentsArbitrary,
  csvTextArbitrary,
  isoDateArbitrary,
  shuffledArbitrary,
  transactionArbitrary,
} from '../test/arbitraries';
import { parse, parseAmountCents, parseDate } from './parse';
import type { DateFormat, Transaction } from './types';

const RUNS = { numRuns: 100 };

function dollars(cents: number): string {
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

function withCommas(cents: number): string {
  const whole = String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${whole}.${String(cents % 100).padStart(2, '0')}`;
}

function quote(text: string): string {
  return `"${text.replace(/"/g, '""')}"`;
}

/** Single-column CSV where debits are negative, as banks usually export them. */
function toCsv(transactions: readonly Transaction[]): string {
  const lines = transactions.map((t) => `${t.date},${quote(t.description)},-${dollars(t.amountCents)}`);
  return ['Date,Description,Amount', ...lines].join('\n');
}

function formatDate(iso: string, format: DateFormat): string {
  const [y, m, d] = iso.split('-');
  if (format === 'MM/DD/YYYY') return `${m}/${d}/${y}`;
  if (format === 'DD/MM/YYYY') return `${d}/${m}/${y}`;
  return iso;
}

describe('property 1: CSV parse round-trip', () => {
  it('serialize then parse yields the same transactions', () => {
    fc.assert(
      fc.property(fc.array(transactionArbitrary, { maxLength: 30 }), (txs) => {
        const result = parse(toCsv(txs));
        expect(result.skippedRowCount).toBe(0);
        expect(result.transactions).toEqual(txs);
      }),
      RUNS,
    );
  });

  it('survives debit/credit columns too', () => {
    fc.assert(
      fc.property(fc.array(transactionArbitrary, { minLength: 1, maxLength: 20 }), (txs) => {
        const lines = txs.map((t) => `${t.date},${quote(t.description)},${dollars(t.amountCents)},`);
        const result = parse(['Date,Description,Debit,Credit', ...lines].join('\n'));
        expect(result.transactions).toEqual(txs);
      }),
      RUNS,
    );
  });
});

describe('property 2: parse never throws', () => {
  it('returns a well-formed ParseResult for any text', () => {
    fc.assert(
      fc.property(csvTextArbitrary, (text) => {
        const result = parse(text);
        expect(Array.isArray(result.transactions)).toBe(true);
        expect(Number.isInteger(result.skippedRowCount)).toBe(true);
        expect(result.skippedRowCount).toBeGreaterThanOrEqual(0);
        for (const t of result.transactions) {
          expect(t.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          expect(Number.isInteger(t.amountCents)).toBe(true);
        }
      }),
      RUNS,
    );
  });
});

describe('property 3: amount string format preservation', () => {
  const styles: Array<[string, (cents: number) => string, (cents: number) => number]> = [
    ['plain', (c) => dollars(c), (c) => c],
    ['dollar sign and commas', (c) => `$${withCommas(c)}`, (c) => c],
    ['leading minus', (c) => `-${dollars(c)}`, (c) => -c],
    ['minus before dollar sign', (c) => `-$${withCommas(c)}`, (c) => -c],
    ['accounting parentheses', (c) => `(${dollars(c)})`, (c) => -c],
    ['parentheses with dollar sign', (c) => `($${withCommas(c)})`, (c) => -c],
  ];

  for (const [name, format, expected] of styles) {
    it(`round-trips ${name}`, () => {
      fc.assert(
        fc.property(amountCentsArbitrary, (cents) => {
          expect(parseAmountCents(format(cents))).toBe(expected(cents));
        }),
        RUNS,
      );
    });
  }
});

describe('property 4: date format round-trip', () => {
  const formats: DateFormat[] = ['YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY'];

  it('parseDate inverts every supported format', () => {
    fc.assert(
      fc.property(isoDateArbitrary, fc.constantFrom(...formats), (iso, format) => {
        expect(parseDate(formatDate(iso, format), format)).toBe(iso);
      }),
      RUNS,
    );
  });

  it('parse auto-detects the format when a day above 12 is present', () => {
    fc.assert(
      fc.property(
        fc.array(isoDateArbitrary, { maxLength: 10 }),
        fc.constantFrom(...formats),
        (dates, format) => {
          const all = [...dates, '2024-01-31'];
          const csv = ['Date,Description,Amount', ...all.map((d) => `${formatDate(d, format)},Shop,-1.00`)].join('\n');
          const result = parse(csv);
          expect(result.transactions.map((t) => t.date)).toEqual(all);
        },
      ),
      RUNS,
    );
  });
});

describe('property 5: skipped row count accuracy', () => {
  const validRow = fc.tuple(isoDateArbitrary, amountCentsArbitrary).map(([d, c]) => `${d},Shop,-${dollars(c)}`);
  const invalidRow = fc.constantFrom(
    'not-a-date,Shop,-5.00',
    '2024-02-30,Shop,-5.00',
    '2024-03-01,Shop,abc',
    '2024-03-01,,-5.00',
    '2024-03-01,Shop,',
  );

  it('skippedRowCount equals the number of invalid rows', () => {
    const mixed = fc
      .tuple(fc.array(validRow, { maxLength: 15 }), fc.array(invalidRow, { maxLength: 15 }))
      .chain(([valid, invalid]) =>
        shuffledArbitrary([...valid, ...invalid]).map((rows) => ({ rows, valid: valid.length, invalid: invalid.length })),
      );
    fc.assert(
      fc.property(mixed, ({ rows, valid, invalid }) => {
        const result = parse(['Date,Description,Amount', ...rows].join('\n'));
        expect(result.skippedRowCount).toBe(invalid);
        expect(result.transactions).toHaveLength(valid);
      }),
      RUNS,
    );
  });
});
