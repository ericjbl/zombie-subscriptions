import { cadenceUnit, formatCents } from '../../components/format';
import { SignalBadge } from '../../components/SignalBadge';
import { useApp } from '../../hooks/useApp';
import { CancellationSteps } from './CancellationSteps';
import { EmailTemplate } from './EmailTemplate';

export default function SlayFlowScreen(): JSX.Element {
  const { state, actions } = useApp();
  const sub = state.subscriptions.find((s) => s.id === state.currentSlaySubscription);

  if (!sub) {
    return (
      <div className="mx-auto max-w-2xl p-8 text-center">
        <p>Nothing to slay here.</p>
        <button type="button" onClick={actions.goToGraveyard} className="mt-4 rounded border border-fog px-4 py-2">
          Back to the graveyard
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <header>
        <h1 tabIndex={-1} className="outline-none font-display text-4xl text-blood-text">Slay {sub.merchant}</h1>
        <p className="mt-2 text-lg">
          {formatCents(sub.currentCents)}/{cadenceUnit(sub.cadence)} ·{' '}
          <span className="font-bold">{formatCents(sub.annualizedCents)}/year</span> back in your pocket.
        </p>
        {sub.signals.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Why this was flagged">
            {sub.signals.map((s) => (
              <li key={s.kind}>
                <SignalBadge signal={s} asOf={state.asOf} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-fog">We can&apos;t cancel for you. Follow the steps, then confirm below.</p>
      </header>
      <CancellationSteps category={sub.category} />
      <EmailTemplate merchant={sub.merchant} lastCharged={sub.lastCharged} />
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={actions.confirmSlay} className="rounded-lg bg-blood px-6 py-3 font-semibold text-bone hover:brightness-110">
          Confirm: I&apos;m slaying it
        </button>
        <button type="button" onClick={actions.cancelSlayFlow} className="rounded-lg border border-fog px-6 py-3">
          Not yet, go back
        </button>
      </div>
    </div>
  );
}
