// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TRIAGE_KEY_PREFIX,
  clearTriageDecision,
  isStorageAvailable,
  loadTriageDecisions,
  saveTriageDecision,
} from './useLocalStorage';

describe('triage localStorage persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('round-trips saved decisions', () => {
    expect(saveTriageDecision('cryptflix', 'slay')).toBe(true);
    expect(saveTriageDecision('gymco', 'keep')).toBe(true);
    expect(loadTriageDecisions(['cryptflix', 'gymco'])).toEqual({
      cryptflix: 'slay',
      gymco: 'keep',
    });
  });

  it('writes only prefixed keys with exact decision values', () => {
    saveTriageDecision('cryptflix', 'slay');
    expect(window.localStorage.length).toBe(1);
    expect(window.localStorage.key(0)).toBe(`${TRIAGE_KEY_PREFIX}cryptflix`);
    expect(window.localStorage.getItem(`${TRIAGE_KEY_PREFIX}cryptflix`)).toBe('slay');
  });

  it('ignores corrupted values', () => {
    window.localStorage.setItem(`${TRIAGE_KEY_PREFIX}a`, '{"x":1}');
    window.localStorage.setItem(`${TRIAGE_KEY_PREFIX}b`, 'KEEP');
    expect(loadTriageDecisions(['a', 'b'])).toEqual({});
  });

  it('does not return ids that were not requested', () => {
    saveTriageDecision('a', 'keep');
    saveTriageDecision('b', 'slay');
    expect(loadTriageDecisions(['a'])).toEqual({ a: 'keep' });
  });

  it('clears a decision', () => {
    saveTriageDecision('a', 'keep');
    expect(clearTriageDecision('a')).toBe(true);
    expect(loadTriageDecisions(['a'])).toEqual({});
  });

  it('never throws when storage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(saveTriageDecision('a', 'keep')).toBe(false);
    expect(loadTriageDecisions(['a'])).toEqual({});
    expect(clearTriageDecision('a')).toBe(false);
    expect(isStorageAvailable()).toBe(false);
  });

  it('reports availability when storage works', () => {
    expect(isStorageAvailable()).toBe(true);
    expect(window.localStorage.length).toBe(0);
  });
});
