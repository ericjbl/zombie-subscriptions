import { formatCents } from '../../components/format';
import type { Subscription } from '../../engine/types';
import { useApp } from '../../hooks/useApp';

export function TriageButtons({ sub }: { sub: Subscription }): JSX.Element {
  const { state, actions } = useApp();
  const decision = state.triageDecisions.get(sub.id);

  if (decision) {
    const label =
      decision === 'keep' ? '✔ Kept: you still use it' : `☠ Slain: saves ${formatCents(sub.annualizedCents)}/year`;
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className={`font-semibold ${decision === 'keep' ? 'text-rot' : 'text-spirit'}`}>{label}</span>
        <button
          type="button"
          onClick={() => actions.triageSubscription(sub.id, null)}
          aria-label={`Undo decision for ${sub.merchant}`}
          className="rounded border border-fog px-3 py-1 text-sm hover:bg-night"
        >
          Undo
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-3">
      <button
        type="button"
        onClick={() => actions.triageSubscription(sub.id, 'keep')}
        aria-label={`Still using ${sub.merchant}`}
        className="rounded-lg border-2 border-rot px-4 py-2 font-semibold hover:bg-night"
      >
        Still using it
      </button>
      <button
        type="button"
        onClick={() => actions.startSlayFlow(sub.id)}
        aria-label={`Slay ${sub.merchant}`}
        className="rounded-lg bg-blood px-4 py-2 font-semibold text-bone hover:brightness-110"
      >
        Slay it
      </button>
    </div>
  );
}
