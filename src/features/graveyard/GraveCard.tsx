import { motion, useReducedMotion } from 'framer-motion';
import { cadenceUnit, formatCents, formatMonth } from '../../components/format';
import { SignalBadge } from '../../components/SignalBadge';
import { Tombstone, type TombstoneState } from '../../components/Tombstone';
import type { Subscription } from '../../engine/types';
import type { Decision } from '../../context/appState';
import { TriageButtons } from '../triage/TriageButtons';

type Props = { sub: Subscription; decision?: Decision; asOf: string | null; index: number };

export function GraveCard({ sub, decision, asOf, index }: Props): JSX.Element {
  const reduce = useReducedMotion();
  const state: TombstoneState = decision === 'slay' ? 'slain' : decision === 'keep' ? 'kept' : 'zombie';
  // Slain cards keep full opacity: dimming text drops fog/blood-text below AA. Meaning is carried by the
  // strikethrough, the "☠ Slain" label, and the missing zombie head.
  const slain = decision === 'slay';
  const first = sub.occurrences[0]?.date;
  const nameId = `grave-${sub.id}-name`;
  const label = `${sub.merchant}, ${sub.cadence}, ${formatCents(sub.currentCents)} per charge, ${formatCents(sub.annualizedCents)} per year`;

  return (
    <motion.li
      aria-labelledby={nameId}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 100 }}
      animate={
        slain
          ? reduce
            ? { opacity: 1, y: 0 }
            : { opacity: 1, y: 0, scale: 0.97, rotate: -1 }
          : { opacity: 1, y: 0, scale: 1, rotate: 0 }
      }
      transition={{ duration: reduce ? 0.01 : slain ? 0.6 : 0.4, delay: reduce || slain ? 0 : Math.min(index, 12) * 0.08 }}
      className="flex gap-4 rounded-xl border border-fog bg-crypt p-4"
    >
      <span id={nameId} className="sr-only">
        {label}
      </span>
      <Tombstone annualizedCents={sub.annualizedCents} state={state} />
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <h3 className={`text-lg font-semibold ${slain ? 'line-through' : ''}`}>{sub.merchant}</h3>
          <p className="text-fog">
            {formatCents(sub.currentCents)}/{cadenceUnit(sub.cadence)} · {sub.cadence}
            {first ? ` · since ${formatMonth(first)}` : ''} · {sub.occurrences.length} charges
          </p>
          <p className="text-xl font-bold text-blood-text">{formatCents(sub.annualizedCents)}/year</p>
        </div>
        {sub.signals.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label={`Why ${sub.merchant} was flagged`}>
            {sub.signals.map((s) => (
              <li key={s.kind}>
                <SignalBadge signal={s} asOf={asOf} />
              </li>
            ))}
          </ul>
        )}
        <TriageButtons sub={sub} />
      </div>
    </motion.li>
  );
}
