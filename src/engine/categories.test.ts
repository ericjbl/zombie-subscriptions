import { describe, expect, it } from 'vitest';
import { categorize, isEssential } from './categories';

describe('categorize', () => {
  it.each([
    ['Banshee Music Premium', 'music'],
    ['Howl Radio Plus', 'music'],
    ['Cryptflix', 'video'],
    ['Phantom Cloud 2tb Storage', 'cloud-storage'],
    ['Witchcraft Vpn Annual', 'vpn'],
    ['Ghoulgym Membership', 'fitness'],
    ['Hollow News Digital', 'news'],
    ['Grimoire Ai Pro', 'ai-tools'],
    ['Spectral Photo Editor', 'creative'],
    ['Cauldron Coffee Club Qtrly', 'food-drink'],
    ['Mummy Meal Kit', 'meal-kit'],
    ['Ossuary Apartments Rent', 'housing'],
    ['Voidlight Electric', 'utilities'],
  ])('maps %s to %s', (merchant, category) => {
    expect(categorize(merchant)).toBe(category);
  });

  it.each(['Taco Tomb', 'Moonlight Market', 'Skull & Beans Coffee'])(
    'maps unknown merchant %s to other',
    (merchant) => {
      expect(categorize(merchant)).toBe('other');
    },
  );

  it.each([
    ['Prodigy Aisle Store', 'other'], // contains "ai" as a substring only
    ['Gasket World', 'other'], // contains "gas" as a substring only
    ['Waterloo Cafe', 'other'], // contains "water" as a substring only
    ['Parent Trap Shop', 'other'], // contains "rent" as a substring only
  ])('does not match substrings: %s', (merchant, category) => {
    expect(categorize(merchant)).toBe(category);
  });

  it('is case-insensitive', () => {
    expect(categorize('CRYPTFLIX')).toBe('video');
    expect(categorize('banshee music premium')).toBe('music');
    expect(categorize('GrImOiRe AI pro')).toBe('ai-tools');
  });

  it('puts Grimoire Ai Pro and Spectral Photo Editor in different categories', () => {
    expect(categorize('Grimoire Ai Pro')).not.toBe(categorize('Spectral Photo Editor'));
  });
});

describe('isEssential', () => {
  it.each(['housing', 'utilities', 'loans', 'insurance'])('%s is essential', (c) => {
    expect(isEssential(c)).toBe(true);
  });

  it.each(['music', 'other'])('%s is not essential', (c) => {
    expect(isEssential(c)).toBe(false);
  });
});
