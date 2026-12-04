/**
 * Shared engine types. Pure TypeScript: no React or DOM imports.
 */

/**
 * A single parsed bank/card transaction.
 */
export type Transaction = {
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  /** Raw description from the CSV. */
  description: string;
  /**
   * Integer number of cents (never a float). Debit (money out) is positive,
   * credit (money in) is negative.
   */
  amountCents: number;
};

export type Cadence = 'weekly' | 'monthly' | 'quarterly' | 'annual';

export type Signal =
  | { kind: 'price-creep'; fromCents: number; toCents: number; since: string }
  | { kind: 'trial-conversion'; trialDate: string }
  | { kind: 'doppelganger'; category: string; others: string[] }
  | { kind: 'annual-ambush'; renewsOn: string };

export type Subscription = {
  /** Stable hash of merchant + cadence. */
  id: string;
  /** Normalized merchant name. */
  merchant: string;
  category: string;
  cadence: Cadence;
  /** All charges for this merchant. */
  occurrences: Transaction[];
  /** Most recent charge, in integer cents. */
  currentCents: number;
  /** Projected yearly cost, in integer cents. */
  annualizedCents: number;
  /** Sum of all occurrences, in integer cents. */
  lifetimeCents: number;
  /** ISO date of the most recent charge. */
  lastCharged: string;
  /** ISO date of the next expected charge. */
  nextExpected: string;
  /** True if the next charge is not overdue. */
  active: boolean;
  signals: Signal[];
};

export type DateFormat = 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
export type AmountFormat = 'single' | 'debit-credit';

export type ParseResult = {
  transactions: Transaction[];
  skippedRowCount: number;
  detectedFormat: {
    dateFormat: DateFormat;
    amountFormat: AmountFormat;
  };
  /** True when required columns could not be auto-detected and no mapping was given. */
  needsMapping?: boolean;
  /** CSV header names, provided when `needsMapping` is true so the UI can offer a mapper. */
  headers?: string[];
};

/**
 * Column assignment. Provide either `amount`, or `debit` and `credit`.
 * Values are header names exactly as they appear in the CSV.
 */
export type ColumnMapping = {
  date: string;
  description: string;
  amount?: string;
  debit?: string;
  credit?: string;
};
