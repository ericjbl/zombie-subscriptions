import { describe, expect, it } from 'vitest';
import { normalize } from './normalize';

describe('normalize: suffix stripping', () => {
  it('drops everything after * (reference code, city, state)', () => {
    expect(normalize('CRYPTFLIX*8842 LOS GATOS CA')).toBe('Cryptflix');
    expect(normalize('MERCHANT*1234')).toBe('Merchant');
  });

  it('strips .COM and trailing digits', () => {
    expect(normalize('CRYPTFLIX.COM 0391')).toBe('Cryptflix');
    expect(normalize('SERVICE.COM')).toBe('Service');
  });

  it('strips #store numbers', () => {
    expect(normalize('MERCHANT#77')).toBe('Merchant');
    expect(normalize('GHOULGYM MEMBERSHIP #77')).toBe('Ghoulgym Membership');
  });

  it('strips trailing numeric tokens but keeps mixed alphanumeric tokens', () => {
    expect(normalize('BANSHEE MUSIC PREMIUM 4214')).toBe('Banshee Music Premium');
    expect(normalize('PHANTOM CLOUD 2TB STORAGE')).toBe('Phantom Cloud 2tb Storage');
  });
});

describe('normalize: casing and whitespace', () => {
  it('title-cases after spaces and hyphens', () => {
    expect(normalize('BAT-BAZAAR ORDER 470010')).toBe('Bat-Bazaar Order');
    expect(normalize('netflix')).toBe('Netflix');
  });

  it('collapses whitespace', () => {
    expect(normalize('  GHOUL   GYM \t PLUS  ')).toBe('Ghoul Gym Plus');
  });

  it('keeps distinct services distinct', () => {
    expect(normalize('SPECTRAL PHOTO TRIAL')).toBe('Spectral Photo Trial');
    expect(normalize('SPECTRAL PHOTO EDITOR')).toBe('Spectral Photo Editor');
    expect(normalize('SPECTRAL PHOTO TRIAL')).not.toBe(normalize('SPECTRAL PHOTO EDITOR'));
  });

  it('returns empty string for empty or whitespace-only input', () => {
    expect(normalize('')).toBe('');
    expect(normalize('   \t ')).toBe('');
  });
});

describe('normalize: determinism and idempotence', () => {
  const inputs = [
    'CRYPTFLIX*8842 LOS GATOS CA',
    'CRYPTFLIX.COM 0391',
    'GHOULGYM MEMBERSHIP #77',
    'PHANTOM CLOUD 2TB STORAGE',
    'BAT-BAZAAR ORDER 470010',
    '',
  ];

  it('is deterministic', () => {
    for (const s of inputs) expect(normalize(s)).toBe(normalize(s));
  });

  it('is idempotent', () => {
    for (const s of inputs) expect(normalize(normalize(s))).toBe(normalize(s));
  });

  it('maps variants of one merchant to the same name', () => {
    expect(normalize('CRYPTFLIX*8842 LOS GATOS CA')).toBe(normalize('CRYPTFLIX.COM 0391'));
  });
});
