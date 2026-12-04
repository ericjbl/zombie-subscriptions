import Papa from 'papaparse';
import type {
  AmountFormat,
  ColumnMapping,
  DateFormat,
  ParseResult,
  Transaction,
} from './types';

const DEFAULT_DATE_FORMAT: DateFormat = 'MM/DD/YYYY';

const ISO_RE = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/;
const SLASH_RE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/;

/** Find the first header matching any of the patterns (patterns in priority order). */
function findHeader(headers: string[], patterns: RegExp[]): string | undefined {
  for (const pattern of patterns) {
    const hit = headers.find((h) => pattern.test(h));
    if (hit !== undefined) return hit;
  }
  return undefined;
}

/**
 * Auto-detect the date, description and amount columns from CSV headers.
 * Returns null when the required columns cannot be found.
 */
export function detectColumns(headers: string[]): ColumnMapping | null {
  const clean = headers.map((h) => h.trim()).filter((h) => h.length > 0);
  const date = findHeader(clean, [/^date$/i, /trans.*date/i, /post.*date/i, /date/i]);
  const description = findHeader(clean, [
    /^description$/i,
    /description/i,
    /merchant/i,
    /payee/i,
    /details?/i,
    /memo/i,
  ]);
  if (date === undefined || description === undefined) return null;

  const debit = findHeader(clean, [/^debit/i, /withdrawal/i]);
  const credit = findHeader(clean, [/^credit/i, /deposit/i]);
  if (debit !== undefined && credit !== undefined && debit !== credit) {
    return { date, description, debit, credit };
  }
  const amount = findHeader(clean, [/^amount$/i, /amount/i]);
  if (amount === undefined) return null;
  return { date, description, amount };
}

/**
 * Parse an amount string to integer cents (sign preserved as written).
 * Handles `$1,234.56`, `1234.56`, `-17.99`, `(12.99)` and `-$5`.
 * Returns null when unparseable.
 */
export function parseAmountCents(raw: string): number | null {
  let s = raw.trim();
  if (s.length === 0) return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/[$,\s]/g, '');
  if (s.startsWith('-')) {
    negative = !negative;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  } else if (s.endsWith('-')) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  const m = /^(\d*)(?:\.(\d*))?$/.exec(s);
  if (m === null) return null;
  const whole = m[1] ?? '';
  const frac = m[2] ?? '';
  if (whole.length === 0 && frac.length === 0) return null;
  const padded = (frac + '00').slice(0, 2);
  let cents = Number(whole || '0') * 100 + Number(padded);
  if (frac.length > 2 && Number(frac[2]) >= 5) cents += 1;
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}

function isValidYmd(y: number, m: number, d: number): boolean {
  if (m < 1 || m > 12 || d < 1) return false;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return d <= days;
}

function toIso(y: number, m: number, d: number): string | null {
  if (!isValidYmd(y, m, d)) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function fullYear(raw: string): number {
  const y = Number(raw);
  return raw.length === 2 ? 2000 + y : y;
}

/** Parse a date string to ISO `YYYY-MM-DD` using the given format. ISO input is always accepted. */
export function parseDate(raw: string, format: DateFormat): string | null {
  const s = raw.trim();
  const iso = ISO_RE.exec(s);
  if (iso !== null) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const sl = SLASH_RE.exec(s);
  if (sl === null) return null;
  const a = Number(sl[1]);
  const b = Number(sl[2]);
  const y = fullYear(sl[3] ?? '');
  return format === 'DD/MM/YYYY' ? toIso(y, b, a) : toIso(y, a, b);
}

/** Detect the date format by scanning all values. */
export function detectDateFormat(values: string[]): DateFormat {
  let iso = 0;
  let slash = 0;
  let firstOver12 = false;
  let secondOver12 = false;
  for (const raw of values) {
    const s = raw.trim();
    if (ISO_RE.test(s)) {
      iso += 1;
      continue;
    }
    const m = SLASH_RE.exec(s);
    if (m === null) continue;
    slash += 1;
    if (Number(m[1]) > 12) firstOver12 = true;
    if (Number(m[2]) > 12) secondOver12 = true;
  }
  if (iso > 0 && iso >= slash) return 'YYYY-MM-DD';
  if (firstOver12 && !secondOver12) return 'DD/MM/YYYY';
  if (secondOver12 && !firstOver12) return 'MM/DD/YYYY';
  return DEFAULT_DATE_FORMAT;
}

function emptyResult(extra: Partial<ParseResult> = {}): ParseResult {
  return {
    transactions: [],
    skippedRowCount: 0,
    detectedFormat: { dateFormat: DEFAULT_DATE_FORMAT, amountFormat: 'single' },
    ...extra,
  };
}

type Row = Record<string, string | undefined>;

function readRows(csvText: string): { headers: string[]; rows: Row[] } {
  try {
    const result = Papa.parse<Row>(csvText, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h: string) => h.trim(),
    });
    const headers = (result.meta.fields ?? []).filter((h) => h.length > 0);
    return { headers, rows: Array.isArray(result.data) ? result.data : [] };
  } catch {
    return { headers: [], rows: [] };
  }
}

function cell(row: Row, column: string | undefined): string {
  if (column === undefined) return '';
  const v = row[column];
  return typeof v === 'string' ? v : '';
}

/** Signed debit-positive cents for a row, or null if unparseable. */
function rowAmountCents(row: Row, mapping: ColumnMapping): number | null {
  if (mapping.amount !== undefined) {
    const parsed = parseAmountCents(cell(row, mapping.amount));
    // Single column: debits are negative, so flip to debit-positive.
    return parsed === null ? null : parsed === 0 ? 0 : -parsed;
  }
  const debitRaw = cell(row, mapping.debit).trim();
  const creditRaw = cell(row, mapping.credit).trim();
  if (debitRaw === '' && creditRaw === '') return null;
  const debit = debitRaw === '' ? 0 : parseAmountCents(debitRaw);
  const credit = creditRaw === '' ? 0 : parseAmountCents(creditRaw);
  if (debit === null || credit === null) return null;
  return Math.abs(debit) - Math.abs(credit);
}

/**
 * Parse CSV text into transactions. Never throws.
 * When columns cannot be auto-detected and no mapping is supplied, returns an
 * empty result with `needsMapping: true` and the CSV `headers`.
 */
export function parse(csvText: string, mapping?: ColumnMapping): ParseResult {
  try {
    const { headers, rows } = readRows(typeof csvText === 'string' ? csvText : '');
    if (headers.length === 0) return emptyResult();

    const columns = mapping ?? detectColumns(headers);
    if (columns === null) return emptyResult({ needsMapping: true, headers });

    const dateFormat = detectDateFormat(rows.map((r) => cell(r, columns.date)));
    const amountFormat: AmountFormat = columns.amount !== undefined ? 'single' : 'debit-credit';

    const transactions: Transaction[] = [];
    let skippedRowCount = 0;
    for (const row of rows) {
      const date = parseDate(cell(row, columns.date), dateFormat);
      const description = cell(row, columns.description).trim();
      const amountCents = rowAmountCents(row, columns);
      if (date === null || description === '' || amountCents === null) {
        skippedRowCount += 1;
        continue;
      }
      transactions.push({ date, description, amountCents });
    }
    return { transactions, skippedRowCount, detectedFormat: { dateFormat, amountFormat } };
  } catch {
    return emptyResult();
  }
}
