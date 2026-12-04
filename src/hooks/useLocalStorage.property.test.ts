// @vitest-environment jsdom
import fc from 'fast-check';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  TRIAGE_KEY_PREFIX,
  loadTriageDecisions,
  saveTriageDecision,
  type TriageDecision,
} from './useLocalStorage';

const RUNS = { numRuns: 100 };
const idArbitrary = fc.stringMatching(/^[a-z0-9]+(-[a-z0-9]+){0,3}$/);
const decisionArbitrary = fc.constantFrom<TriageDecision>('keep', 'slay');

beforeEach(() => {
  window.localStorage.clear();
});

describe('property 17: localStorage stores only merchant IDs and decisions', () => {
  it('every key is prefixed and every value is keep or slay', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(idArbitrary, decisionArbitrary), { maxLength: 30 }), (steps) => {
        window.localStorage.clear();
        for (const [id, decision] of steps) saveTriageDecision(id, decision);
        const ids = new Set(steps.map(([id]) => id));
        expect(window.localStorage.length).toBe(ids.size);
        for (let i = 0; i < window.localStorage.length; i++) {
          const key = window.localStorage.key(i) ?? '';
          expect(key.startsWith(TRIAGE_KEY_PREFIX)).toBe(true);
          expect(ids.has(key.slice(TRIAGE_KEY_PREFIX.length))).toBe(true);
          expect(['keep', 'slay']).toContain(window.localStorage.getItem(key));
        }
      }),
      RUNS,
    );
  });
});

describe('property 18: triage persistence round-trip', () => {
  it('the last saved decision for each ID is restored', () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(idArbitrary, decisionArbitrary), { minLength: 1, maxLength: 30 }), (steps) => {
        window.localStorage.clear();
        const expected: Record<string, TriageDecision> = {};
        for (const [id, decision] of steps) {
          saveTriageDecision(id, decision);
          expected[id] = decision;
        }
        expect(loadTriageDecisions(Object.keys(expected))).toEqual(expected);
      }),
      RUNS,
    );
  });
});
