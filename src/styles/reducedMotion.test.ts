import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/globals.css', 'utf8');

describe('prefers-reduced-motion', () => {
  const block = /@media \(prefers-reduced-motion: reduce\)\s*\{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';

  it('has a reduced-motion media query', () => {
    expect(block).not.toBe('');
  });

  it('applies to every element and pseudo-element', () => {
    expect(block).toMatch(/\*,\s*\*::before,\s*\*::after/);
  });

  it('collapses animation and transition durations and stops looping', () => {
    expect(block).toMatch(/animation-duration:\s*0\.01ms\s*!important/);
    expect(block).toMatch(/animation-iteration-count:\s*1\s*!important/);
    expect(block).toMatch(/transition-duration:\s*0\.01ms\s*!important/);
  });
});
