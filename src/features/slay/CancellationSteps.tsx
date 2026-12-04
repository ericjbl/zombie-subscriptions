import { useState } from 'react';
import { getCancellationSteps } from '../../engine/cancel';

export function CancellationSteps({ category }: { category: string }): JSX.Element {
  const steps = getCancellationSteps(category);
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const toggle = (i: number): void => {
    const next = new Set(done);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setDone(next);
  };
  return (
    <section aria-labelledby="steps-heading">
      <h2 id="steps-heading" className="text-xl font-semibold">
        How to cancel
      </h2>
      <ol className="mt-3 space-y-3">
        {steps.map((step, i) => (
          <li key={step}>
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={done.has(i)}
                onChange={() => toggle(i)}
                className="mt-1 h-5 w-5 accent-rot"
              />
              <span className={done.has(i) ? 'text-fog line-through' : ''}>
                <span className="font-semibold">Step {i + 1}.</span> {step}
              </span>
            </label>
          </li>
        ))}
      </ol>
    </section>
  );
}
