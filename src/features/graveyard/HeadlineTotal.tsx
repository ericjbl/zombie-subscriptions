import { formatCents } from '../../components/format';

export function HeadlineTotal({ totalCents, count }: { totalCents: number; count: number }): JSX.Element {
  return (
    <section aria-labelledby="headline" className="py-8 text-center">
      <h1 id="headline" tabIndex={-1} className="outline-none font-display text-3xl tracking-wide md:text-5xl">
        These zombies cost you{' '}
        <span className="text-blood-text" data-testid="headline-total">
          {formatCents(totalCents)}
        </span>
        /year
      </h1>
      <p className="mt-2 text-fog">
        {count} recurring {count === 1 ? 'charge' : 'charges'} we think you may have forgotten. You decide which to keep.
      </p>
    </section>
  );
}
