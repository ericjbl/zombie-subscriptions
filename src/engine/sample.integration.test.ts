import { describe, expect, it } from 'vitest';
import { expectedHeadlineCents, expectedZombies, sampleCsv } from '../test/fixtures';
import { detect, isZombie } from './detect';
import { parse } from './parse';

const subs = detect(parse(sampleCsv).transactions);
const zombies = subs.filter(isZombie);

// EXPECTED.md uses display names (e.g. "AI", no "Qtrly" suffix); the engine title-cases and keeps
// the bank's full text, so match case-insensitively on the name prefix.
describe('demo/EXPECTED.md acceptance table', () => {
  it('lists 10 zombies', () => {
    expect(expectedZombies()).toHaveLength(10);
  });

  it('detects each expected zombie with the expected cadence and annual cost', () => {
    for (const expected of expectedZombies()) {
      const found = zombies.find((z) => z.merchant.toLowerCase().startsWith(expected.merchant.toLowerCase()));
      expect(found, expected.merchant).toBeDefined();
      expect(found?.cadence).toBe(expected.cadence);
      expect(found?.annualizedCents).toBe(expected.annualizedCents);
    }
    expect(zombies).toHaveLength(expectedZombies().length);
  });

  it('matches the headline total', () => {
    const total = zombies.reduce((sum, z) => sum + z.annualizedCents, 0);
    expect(Math.abs(total - expectedHeadlineCents())).toBeLessThanOrEqual(1);
  });
});
