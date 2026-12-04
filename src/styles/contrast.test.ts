import { describe, expect, it } from 'vitest';
import configSource from '../../tailwind.config.js?raw';

// Read hex values straight from tailwind.config so the test tracks the real tokens.
const palette: Record<string, string> = Object.fromEntries(
  [...configSource.matchAll(/^\s*'?([a-z-]+)'?:\s*'(#[0-9A-Fa-f]{6})'/gm)].map((m) => [m[1], m[2]]),
);

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const n = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.2126 * channel(n[0]) + 0.7152 * channel(n[1]) + 0.0722 * channel(n[2]);
}

export function contrast(a: string, b: string): number {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const c = (name: string): string => palette[name];

// [foreground, background, minimum ratio, where it is used]
const TEXT_PAIRS: [string, string, number, string][] = [
  ['bone', 'night', 4.5, 'body text'],
  ['bone', 'crypt', 4.5, 'card text, textarea'],
  ['fog', 'night', 4.5, 'secondary text, savings meter label'],
  ['fog', 'crypt', 4.5, 'secondary text in cards'],
  ['rot', 'night', 4.5, 'kept label, empty heading'],
  ['rot', 'crypt', 4.5, 'kept label on card'],
  ['spirit', 'night', 4.5, 'savings meter, footer'],
  ['spirit', 'crypt', 4.5, 'slain label, summary'],
  ['candle', 'night', 4.5, 'signal badge'],
  ['blood-text', 'night', 4.5, 'cost text'],
  ['blood-text', 'crypt', 4.5, 'cost on card, slay heading'],
  ['bone', 'blood', 4.5, 'Slay / CTA button label'],
  ['night', 'spirit', 4.5, 'download / copy buttons'],
  ['night', 'bone', 4.5, 'skip link'],
];

const NON_TEXT_PAIRS: [string, string, string][] = [
  ['fog', 'night', 'control borders'],
  ['fog', 'crypt', 'card and control borders'],
  ['spirit', 'night', 'focus ring, dragging border'],
  ['spirit', 'crypt', 'focus ring on card'],
  ['rot', 'crypt', 'Still using it border'],
  ['candle', 'night', 'badge border'],
];

describe('palette contrast (WCAG AA)', () => {
  it.each(TEXT_PAIRS)('%s on %s >= %f (%s)', (fg, bg, min) => {
    expect(contrast(c(fg), c(bg))).toBeGreaterThanOrEqual(min);
  });

  it.each(NON_TEXT_PAIRS)('non-text %s vs %s >= 3 (%s)', (fg, bg) => {
    expect(contrast(c(fg), c(bg))).toBeGreaterThanOrEqual(3);
  });

  it('keeps bone text readable on blood buttons when hovered (brightness-90)', () => {
    const dim = (hex: string): string =>
      '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.9).toString(16).padStart(2, '0')).join('');
    expect(contrast(c('bone'), dim(c('blood')))).toBeGreaterThanOrEqual(4.5);
  });

  it('documents that raw blood is unfit for normal text', () => {
    expect(contrast(c('blood'), c('night'))).toBeLessThan(4.5);
    expect(contrast(c('blood'), c('crypt'))).toBeLessThan(4.5);
  });
});
