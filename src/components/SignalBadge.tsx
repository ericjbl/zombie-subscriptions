import { daysBetween } from '../engine/signals';
import type { Signal } from '../engine/types';
import { formatCents, formatDate } from './format';

type Props = { signal: Signal; asOf?: string | null };

export function signalText(signal: Signal, asOf?: string | null): { icon: string; label: string; text: string } {
  switch (signal.kind) {
    case 'price-creep':
      return {
        icon: '📈',
        label: 'Price increase',
        text: `Price crept up ${formatCents(signal.toCents - signal.fromCents)} since ${formatDate(signal.since)}`,
      };
    case 'trial-conversion':
      return { icon: '🎣', label: 'Trial converted', text: `Free trial converted on ${formatDate(signal.trialDate)}` };
    case 'doppelganger':
      return {
        icon: '👯',
        label: 'Look-alike',
        text: `Similar to ${signal.others.join(', ')} (${signal.category})`,
      };
    case 'annual-ambush': {
      const days = asOf ? daysBetween(asOf, signal.renewsOn) : null;
      const when = days === null ? `on ${formatDate(signal.renewsOn)}` : `in ${days} days (${formatDate(signal.renewsOn)})`;
      return { icon: '⏰', label: 'Renewal soon', text: `Annual renewal ${when}` };
    }
  }
}

export function SignalBadge({ signal, asOf }: Props): JSX.Element {
  const { icon, label, text } = signalText(signal, asOf);
  return (
    <span className="inline-flex items-start gap-1.5 rounded-full border border-candle bg-night px-3 py-1 text-sm text-candle">
      <span aria-hidden="true">{icon}</span>
      <span>
        <span className="sr-only">{label}: </span>
        {text}
      </span>
    </span>
  );
}
