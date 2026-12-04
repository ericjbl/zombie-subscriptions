import { cadenceUnit, formatCents } from '../../components/format';
import type { Subscription } from '../../engine/types';

/** Markdown checklist of slain subscriptions. */
export function buildChecklist(slain: readonly Subscription[]): string {
  const total = slain.reduce((sum, s) => sum + s.annualizedCents, 0);
  const lines = slain.map(
    (s) => `- [ ] ${s.merchant}: ${formatCents(s.currentCents)}/${cadenceUnit(s.cadence)} (${s.cadence}), ${formatCents(s.annualizedCents)}/year`,
  );
  return ['# Zombie cancellation checklist', '', ...lines, '', `Total savings: ${formatCents(total)}/year`, ''].join('\n');
}
