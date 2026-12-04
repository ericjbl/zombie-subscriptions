import { formatCents } from '../../components/format';
import { useCountUp } from '../../hooks/useCountUp';

export function SavingsMeter({ totalCents }: { totalCents: number }): JSX.Element {
  const shown = useCountUp(totalCents);
  return (
    <header className="sticky top-0 z-20 border-b border-spirit bg-night/95 px-4 py-3 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-baseline justify-between gap-4">
        <span className="text-sm uppercase tracking-wide text-fog">Saved per year</span>
        <span className="text-2xl font-bold text-spirit" aria-hidden="true" data-testid="savings-visual">
          {formatCents(shown)}
        </span>
        <span role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="savings-meter">
          Saving {formatCents(totalCents)} per year
        </span>
      </div>
    </header>
  );
}
