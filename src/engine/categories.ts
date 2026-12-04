/**
 * Keyword -> category mapping for normalized merchant names.
 * Pure TS, no DOM/React. Matching is on whole-word (or whole-phrase) boundaries.
 */

export const ESSENTIAL_CATEGORIES = ['housing', 'utilities', 'loans', 'insurance'] as const;

export type EssentialCategory = (typeof ESSENTIAL_CATEGORIES)[number];

/**
 * Ordered [category, keywords] pairs. The first category with a matching keyword wins,
 * so essentials come first (e.g. "rent" beats anything else), then specific
 * categories before broader ones (ai-tools and creative before software).
 */
export const CATEGORY_KEYWORDS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['housing', ['rent', 'mortgage', 'apartment', 'apartments', 'ossuary']],
  ['utilities', ['electric', 'electricity', 'gas', 'water', 'internet', 'phone', 'voidlight']],
  ['insurance', ['insurance', 'policy']],
  ['loans', ['loan', 'loans', 'financing']],
  ['music', ['music', 'radio', 'spotify', 'tidal', 'pandora', 'banshee', 'howl']],
  ['video', ['netflix', 'hulu', 'disney', 'hbo', 'prime video', 'youtube', 'cryptflix']],
  ['cloud-storage', ['cloud', 'dropbox', 'icloud', 'google one', 'onedrive']],
  ['vpn', ['vpn', 'nordvpn', 'expressvpn']],
  ['fitness', ['gym', 'peloton', 'fitbit', 'strava', 'ghoulgym']],
  ['news', ['news', 'nytimes', 'wsj', 'substack']],
  ['ai-tools', ['ai', 'gpt', 'chatgpt', 'openai', 'grimoire']],
  ['creative', ['photo', 'editor', 'adobe', 'spectral']],
  ['software', ['microsoft', 'github', 'software']],
  ['meal-kit', ['meal kit', 'meal']],
  ['food-drink', ['coffee club', 'subscription box', 'cauldron']],
];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 0);
}

function containsPhrase(tokens: readonly string[], phrase: readonly string[]): boolean {
  if (phrase.length === 0 || phrase.length > tokens.length) return false;
  for (let i = 0; i <= tokens.length - phrase.length; i++) {
    if (phrase.every((word, j) => tokens[i + j] === word)) return true;
  }
  return false;
}

export function categorize(merchant: string): string {
  const tokens = tokenize(merchant);
  for (const [category, keywords] of CATEGORY_KEYWORDS) {
    if (keywords.some((kw) => containsPhrase(tokens, tokenize(kw)))) return category;
  }
  return 'other';
}

export function isEssential(category: string): boolean {
  return (ESSENTIAL_CATEGORIES as readonly string[]).includes(category);
}
