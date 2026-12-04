import { useApp } from '../../hooks/useApp';
import { GraveCard } from './GraveCard';
import { HeadlineTotal } from './HeadlineTotal';
import { SavingsMeter } from './SavingsMeter';
import { SubscriptionSection } from './SubscriptionSection';

export default function GraveyardDashboard(): JSX.Element {
  const { state, derived, actions } = useApp();
  const { zombies, essentials, inactiveSubscriptions, zombieTotalCents, totalSavings } = derived;

  return (
    <>
      <SavingsMeter totalCents={totalSavings} />
      <div className="mx-auto max-w-5xl px-4 pb-16">
        {zombies.length > 0 ? (
          <>
            <HeadlineTotal totalCents={zombieTotalCents} count={zombies.length} />
            {state.skippedRowCount > 0 && (
              <p role="status" className="mb-4 text-center text-fog">
                {state.skippedRowCount} {state.skippedRowCount === 1 ? 'row' : 'rows'} in your file couldn&apos;t be read and{' '}
                {state.skippedRowCount === 1 ? 'was' : 'were'} skipped.
              </p>
            )}
            <section aria-labelledby="graveyard-heading">
              <h2 id="graveyard-heading" className="sr-only">
                Your graveyard
              </h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {zombies.map((sub, i) => (
                  <GraveCard key={sub.id} sub={sub} decision={state.triageDecisions.get(sub.id)} asOf={state.asOf} index={i} />
                ))}
              </ul>
            </section>
          </>
        ) : (
          <section className="py-16 text-center" aria-labelledby="empty-heading">
            <h1 id="empty-heading" tabIndex={-1} className="outline-none font-display text-4xl text-rot">
              No zombies found
            </h1>
            <p className="mt-3 text-fog">We didn&apos;t spot any forgotten recurring charges in this file. Nice and tidy.</p>
          </section>
        )}
        <div className="mt-8 space-y-4">
          <SubscriptionSection
            title="Laid to rest"
            blurb="These stopped charging you. Nothing to do."
            subs={inactiveSubscriptions}
            showLast
          />
          <SubscriptionSection
            title="Essentials"
            blurb="Rent, utilities and similar. Not counted in the zombie total."
            subs={essentials}
          />
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={actions.goToSummary} className="rounded-lg bg-blood px-6 py-3 font-semibold text-bone">
            See my summary
          </button>
          <button type="button" onClick={actions.startOver} className="rounded-lg border border-fog px-6 py-3">
            Start over
          </button>
        </div>
      </div>
      <footer className="px-4 pb-8 text-center text-spirit">
        <p>🔒 Nothing leaves your device. Your file is analyzed right here in your browser.</p>
      </footer>
    </>
  );
}
