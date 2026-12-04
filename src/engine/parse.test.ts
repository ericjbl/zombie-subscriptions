import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { detectColumns, detectDateFormat, parse, parseAmountCents, parseDate } from './parse';

describe('parse: single amount column', () => {
  it('flips negative debits to positive cents and credits to negative', () => {
    const csv = 'Date,Description,Amount\n2024-01-05,NETFLIX,-15.49\n2024-01-06,PAYROLL,2500.00\n';
    const r = parse(csv);
    expect(r.transactions).toEqual([
      { date: '2024-01-05', description: 'NETFLIX', amountCents: 1549 },
      { date: '2024-01-06', description: 'PAYROLL', amountCents: -250000 },
    ]);
    expect(r.detectedFormat.amountFormat).toBe('single');
    expect(r.skippedRowCount).toBe(0);
  });
});

describe('parse: debit/credit columns', () => {
  it('computes debit minus credit', () => {
    const csv =
      'Date,Description,Debit,Credit\n2024-02-01,SPOTIFY,9.99,\n2024-02-02,REFUND,,5.00\n';
    const r = parse(csv);
    expect(r.transactions.map((t) => t.amountCents)).toEqual([999, -500]);
    expect(r.detectedFormat.amountFormat).toBe('debit-credit');
  });
});

describe('date format detection', () => {
  it('detects MM/DD/YYYY when second part exceeds 12', () => {
    expect(detectDateFormat(['01/25/2024', '02/03/2024'])).toBe('MM/DD/YYYY');
  });
  it('detects DD/MM/YYYY when first part exceeds 12', () => {
    expect(detectDateFormat(['25/01/2024', '02/03/2024'])).toBe('DD/MM/YYYY');
  });
  it('detects ISO', () => {
    expect(detectDateFormat(['2024-01-25', '2024-02-03'])).toBe('YYYY-MM-DD');
  });
  it('defaults ambiguous dates to MM/DD/YYYY', () => {
    expect(detectDateFormat(['01/02/2024', '03/04/2024'])).toBe('MM/DD/YYYY');
  });
  it('parses dates into ISO per format', () => {
    expect(parseDate('03/04/2024', 'MM/DD/YYYY')).toBe('2024-03-04');
    expect(parseDate('03/04/2024', 'DD/MM/YYYY')).toBe('2024-04-03');
    expect(parseDate('2024-03-04', 'MM/DD/YYYY')).toBe('2024-03-04');
    expect(parseDate('02/30/2024', 'MM/DD/YYYY')).toBeNull();
  });
  it('applies the detected DD/MM/YYYY format in parse', () => {
    const r = parse('Date,Description,Amount\n25/01/2024,A,-1.00\n03/02/2024,B,-2.00\n');
    expect(r.detectedFormat.dateFormat).toBe('DD/MM/YYYY');
    expect(r.transactions.map((t) => t.date)).toEqual(['2024-01-25', '2024-02-03']);
  });
});

describe('parseAmountCents', () => {
  it.each([
    ['$1,234.56', 123456],
    ['1234.56', 123456],
    ['-17.99', -1799],
    ['(12.99)', -1299],
    ['-$5', -500],
    ['0.1', 10],
  ])('parses %s', (raw, cents) => {
    expect(parseAmountCents(raw)).toBe(cents);
  });
  it('returns null for garbage and empty', () => {
    expect(parseAmountCents('abc')).toBeNull();
    expect(parseAmountCents('')).toBeNull();
  });
  it('treats accounting negatives as debits in a single column', () => {
    const r = parse('Date,Description,Amount\n2024-01-01,X,(12.99)\n');
    expect(r.transactions[0]?.amountCents).toBe(1299);
  });
});

describe('invalid rows and empty input', () => {
  it('skips invalid rows and counts them', () => {
    const csv = [
      'Date,Description,Amount',
      '2024-01-01,GOOD,-1.00',
      'not-a-date,BAD DATE,-2.00',
      '2024-01-03,,-3.00',
      '2024-01-04,BAD AMOUNT,abc',
      '2024-01-05,ALSO GOOD,-5.00',
    ].join('\n');
    const r = parse(csv);
    expect(r.transactions).toHaveLength(2);
    expect(r.skippedRowCount).toBe(3);
  });
  it('returns an empty list for empty CSV', () => {
    const r = parse('');
    expect(r.transactions).toEqual([]);
    expect(r.skippedRowCount).toBe(0);
  });
  it('never throws on malformed input', () => {
    const garbage = ['\u0000\u0001', '"unterminated,quote\n1,2', ',,,\n,,,', 'Date\n', '\n\n\n', '{"a":1}'];
    for (const g of garbage) {
      expect(() => parse(g)).not.toThrow();
      expect(Array.isArray(parse(g).transactions)).toBe(true);
    }
  });
});

describe('column detection and mapping', () => {
  it('returns null for unrecognizable headers', () => {
    expect(detectColumns(['foo', 'bar', 'baz'])).toBeNull();
  });
  it('detects common headers', () => {
    expect(detectColumns(['Posting Date', 'Description', 'Amount'])).toEqual({
      date: 'Posting Date',
      description: 'Description',
      amount: 'Amount',
    });
  });
  it('asks for mapping, then parses with an explicit mapping', () => {
    const csv = 'when,what,howmuch\n2024-01-01,NETFLIX,-15.49\n';
    const r = parse(csv);
    expect(r.needsMapping).toBe(true);
    expect(r.headers).toEqual(['when', 'what', 'howmuch']);
    expect(r.transactions).toEqual([]);

    const mapped = parse(csv, { date: 'when', description: 'what', amount: 'howmuch' });
    expect(mapped.needsMapping).toBeUndefined();
    expect(mapped.transactions).toEqual([
      { date: '2024-01-01', description: 'NETFLIX', amountCents: 1549 },
    ]);
  });
});

describe('demo sample CSV', () => {
  it('parses all rows', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const csv = readFileSync(resolve(here, '../../demo/sample-transactions.csv'), 'utf8');
    const r = parse(csv);
    expect(r.transactions).toHaveLength(642);
    expect(r.skippedRowCount).toBe(0);
    expect(r.detectedFormat).toEqual({ dateFormat: 'MM/DD/YYYY', amountFormat: 'single' });
  });
});
