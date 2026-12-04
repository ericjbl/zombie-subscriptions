/**
 * Test fixtures: the demo CSV and the acceptance table from demo/EXPECTED.md.
 * Node-only (reads from disk); import from tests, never from app code.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();

export const sampleCsv: string = readFileSync(resolve(root, 'demo/sample-transactions.csv'), 'utf8');
export const expectedMarkdown: string = readFileSync(resolve(root, 'demo/EXPECTED.md'), 'utf8');

export type ExpectedZombie = { merchant: string; cadence: string; annualizedCents: number };

function dollarsToCents(text: string): number {
  return Math.round(Number(text.replace(/[$,]/g, '')) * 100);
}

/** Rows of the "Active zombies" table in EXPECTED.md. */
export function expectedZombies(): ExpectedZombie[] {
  const section = expectedMarkdown.split('## Active zombies')[1]?.split('**Headline')[0] ?? '';
  const rows: ExpectedZombie[] = [];
  for (const line of section.split('\n')) {
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 5 || !/^\$/.test(cells[4] ?? '')) continue;
    rows.push({ merchant: cells[1], cadence: cells[2], annualizedCents: dollarsToCents(cells[4]) });
  }
  return rows;
}

/** Headline total in cents from EXPECTED.md (the "≈ $X / year" line). */
export function expectedHeadlineCents(): number {
  const m = /Headline:\s*≈\s*(\$[\d,.]+)/.exec(expectedMarkdown);
  if (m === null) throw new Error('Headline not found in demo/EXPECTED.md');
  return dollarsToCents(m[1]);
}
