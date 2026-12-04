import { describe, expect, it } from 'vitest';
import type { Subscription } from '../../engine/types';
import { buildChecklist } from './checklist';

const sub = { merchant: 'Cryptflix', cadence: 'monthly', currentCents: 1799, annualizedCents: 21588 } as Subscription;

describe('buildChecklist', () => {
  it('lists merchant, cadence, annual cost and total', () => {
    const md = buildChecklist([sub]);
    expect(md).toContain('- [ ] Cryptflix: $17.99/month (monthly), $215.88/year');
    expect(md).toContain('Total savings: $215.88/year');
  });
  it('handles empty input', () => {
    expect(buildChecklist([])).toContain('Total savings: $0.00/year');
  });
});
