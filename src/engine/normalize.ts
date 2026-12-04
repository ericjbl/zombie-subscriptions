/**
 * Merchant name normalization. Pure, deterministic, idempotent.
 *
 * Rules, applied in order:
 * 1. Drop everything from the first `*` onward (reference code, city, state).
 * 2. Strip domain suffixes (.com, .net, ...) attached to a word.
 * 3. Strip `#123` store numbers.
 * 4. Strip trailing standalone numeric tokens (" 4214", " 470010").
 *    Tokens that mix letters and digits (e.g. "2TB") are kept.
 * 5. Collapse whitespace and title-case ("AI" becomes "Ai").
 */

const DOMAIN_SUFFIX = /\.(?:com|net|org|io|co|app|tv)\b/gi;
const STORE_NUMBER = /#\s*\d+/g;
const TRAILING_NUMBER = /\s+\d+$/;

function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[\s-])(\p{L})/gu, (_m, sep: string, ch: string) => sep + ch.toUpperCase());
}

export function normalize(rawDescription: string): string {
  const starIndex = rawDescription.indexOf('*');
  const head = starIndex >= 0 ? rawDescription.slice(0, starIndex) : rawDescription;

  let text = head
    .replace(DOMAIN_SUFFIX, '')
    .replace(STORE_NUMBER, '')
    .replace(/\s+/g, ' ')
    .trim();

  while (TRAILING_NUMBER.test(text)) {
    text = text.replace(TRAILING_NUMBER, '').trim();
  }

  return titleCase(text);
}
