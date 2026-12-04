import { cadenceUnit, formatCents, formatDate } from '../../components/format';
import type { Subscription } from '../../engine/types';

type Props = { title: string; blurb: string; subs: Subscription[]; showLast?: boolean };

/** Collapsible read-only list for essentials and "laid to rest" items. */
export function SubscriptionSection({ title, blurb, subs, showLast = false }: Props): JSX.Element | null {
  if (subs.length === 0) return null;
  return (
    <details className="rounded-xl border border-fog bg-crypt p-4">
      <summary className="cursor-pointer">
        <h2 className="inline text-lg font-semibold">
          {title} ({subs.length})
        </h2>
      </summary>
      <p className="mt-2 text-fog">{blurb}</p>
      <ul className="mt-3 space-y-2">
        {subs.map((s) => (
          <li key={s.id} className="flex flex-wrap justify-between gap-2 border-t border-night pt-2">
            <span>
              {s.merchant}
              <span className="text-fog">
                {' '}
                · {formatCents(s.currentCents)}/{cadenceUnit(s.cadence)}
                {showLast ? ` · last charged ${formatDate(s.lastCharged)}` : ''}
              </span>
            </span>
            {showLast && <span className="text-fog">{formatCents(s.lifetimeCents)} total</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}
