import { describe, expect, it } from 'vitest';
import { getCancellationEmail, getCancellationSteps } from './cancel';

describe('getCancellationSteps', () => {
  const generic = getCancellationSteps('unknown-category');

  it('returns generic steps for an unknown category', () => {
    expect(generic.length).toBeGreaterThan(0);
  });

  it.each(['other', 'unknown-category', 'housing'])(
    'returns exactly the generic steps for %s',
    (category) => {
      expect(getCancellationSteps(category)).toEqual(generic);
    },
  );

  it.each([
    'fitness',
    'software',
    'music',
    'video',
    'cloud-storage',
    'vpn',
    'news',
    'ai-tools',
    'creative',
    'meal-kit',
    'food-drink',
  ])('appends specific steps after the generic steps for %s', (category) => {
    const steps = getCancellationSteps(category);
    expect(steps.length).toBeGreaterThan(generic.length);
    expect(steps.slice(0, generic.length)).toEqual(generic);
  });

  it('returns a fresh array on each call', () => {
    const first = getCancellationSteps('fitness');
    const originalLength = first.length;
    const originalFirst = first[0];
    first.push('extra');
    first[0] = 'mutated';
    const second = getCancellationSteps('fitness');
    expect(second).toHaveLength(originalLength);
    expect(second[0]).toBe(originalFirst);

    const g1 = getCancellationSteps('other');
    g1.length = 0;
    expect(getCancellationSteps('other')).toEqual(generic);
  });
});

describe('getCancellationEmail', () => {
  const email = getCancellationEmail('Ghoulgym Membership', '2026-11-20', new Date('2026-11-28T12:00:00Z'));

  it('contains the merchant and last charge date', () => {
    expect(email).toContain('Ghoulgym Membership');
    expect(email).toContain('November 20, 2026');
  });

  it('includes the current date', () => {
    expect(email).toContain('November 28, 2026');
  });

  it('uses the UTC date for the current date', () => {
    const late = getCancellationEmail('Ghoulgym Membership', '2026-11-20', new Date('2026-11-28T23:30:00Z'));
    expect(late).toContain('Sent on November 28, 2026');
  });

  it('falls back to the raw string for a malformed last charged date', () => {
    const bad = getCancellationEmail('Ghoulgym Membership', 'not-a-date', new Date('2026-11-28T12:00:00Z'));
    expect(bad).toContain('My most recent charge was on not-a-date.');
  });
});
