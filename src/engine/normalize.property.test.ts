import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { merchantNameArbitrary, shuffledArbitrary } from '../test/arbitraries';
import { normalize } from './normalize';

const RUNS = { numRuns: 100 };

describe('property 6: normalize determinism', () => {
  it('returns the same result when called twice', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 60 }), (raw) => {
        expect(normalize(raw)).toBe(normalize(raw));
      }),
      RUNS,
    );
  });
});

describe('property 7: normalize title case', () => {
  it('capitalizes the first letter of each word and lowercases the rest', () => {
    const ascii = fc.stringMatching(/^[A-Za-z0-9 #*.-]{0,40}$/);
    fc.assert(
      fc.property(ascii, (raw) => {
        const out = normalize(raw);
        for (let i = 0; i < out.length; i++) {
          if (!/[A-Za-z]/.test(out[i])) continue;
          const startsWord = i === 0 || /[\s-]/.test(out[i - 1]);
          expect(out[i]).toBe(startsWord ? out[i].toUpperCase() : out[i].toLowerCase());
        }
      }),
      RUNS,
    );
  });

  it('never leaves leading, trailing or repeated whitespace', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 60 }), (raw) => {
        const out = normalize(raw);
        expect(out).toBe(out.trim());
        expect(out).not.toMatch(/\s{2,}/);
      }),
      RUNS,
    );
  });
});

describe('property 8: normalize order invariance', () => {
  it('descriptions for one merchant all map to the same canonical name, in any order', () => {
    const variants = (name: string): string[] => [
      name.toUpperCase(),
      `${name.toLowerCase()}.com`,
      `${name.toUpperCase()}*8842 LOS GATOS CA`,
      `${name} #77`,
      `${name.toUpperCase()} 4214`,
    ];
    fc.assert(
      fc.property(
        merchantNameArbitrary.chain((name) =>
          shuffledArbitrary(variants(name)).map((shuffled) => ({ name, shuffled })),
        ),
        ({ name, shuffled }) => {
          const canonical = new Set(shuffled.map(normalize));
          expect([...canonical]).toEqual([name]);
        },
      ),
      RUNS,
    );
  });
});
