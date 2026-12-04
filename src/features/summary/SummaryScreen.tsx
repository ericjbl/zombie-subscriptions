import { cadenceUnit, formatCents } from '../../components/format';
import { useApp } from '../../hooks/useApp';
import { DownloadChecklistButton } from './DownloadChecklistButton';

export default function SummaryScreen(): JSX.Element {
  const { derived, actions } = useApp();
  const { slainZombies, totalSavings } = derived;
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <h1 tabIndex={-1} className="outline-none font-display text-4xl text-rot">Your summary</h1>
      <p className="text-2xl">
        You&apos;re saving{' '}
        <span className="font-bold text-spirit" data-testid="summary-total">
          {formatCents(totalSavings)}
        </span>{' '}
        per year.
      </p>
      {slainZombies.length === 0 ? (
        <p className="text-fog">You haven&apos;t slain anything yet. Head back and pick a zombie.</p>
      ) : (
        <ul className="space-y-2" aria-label="Slain subscriptions">
          {slainZombies.map((s) => (
            <li key={s.id} className="flex justify-between gap-3 rounded border border-fog bg-crypt p-3">
              <span>
                ☠ {s.merchant} <span className="text-fog">· {s.cadence}, {formatCents(s.currentCents)}/{cadenceUnit(s.cadence)}</span>
              </span>
              <span className="font-semibold">{formatCents(s.annualizedCents)}/year</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <DownloadChecklistButton slain={slainZombies} />
        <button type="button" onClick={actions.goToGraveyard} className="rounded-lg border border-fog px-6 py-3">
          Back to the graveyard
        </button>
      </div>
    </div>
  );
}
