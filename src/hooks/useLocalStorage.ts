import { useMemo } from 'react';

export type TriageDecision = 'keep' | 'slay';

export const TRIAGE_KEY_PREFIX = 'zombie-triage-';

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function isDecision(value: unknown): value is TriageDecision {
  return value === 'keep' || value === 'slay';
}

export function isStorageAvailable(): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    const probe = `${TRIAGE_KEY_PREFIX}__probe__`;
    storage.setItem(probe, 'keep');
    storage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function loadTriageDecisions(ids: readonly string[]): Record<string, TriageDecision> {
  const result: Record<string, TriageDecision> = {};
  const storage = getStorage();
  if (!storage) return result;
  for (const id of ids) {
    try {
      const value = storage.getItem(`${TRIAGE_KEY_PREFIX}${id}`);
      if (isDecision(value)) result[id] = value;
    } catch {
      return result;
    }
  }
  return result;
}

export function saveTriageDecision(id: string, decision: TriageDecision): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.setItem(`${TRIAGE_KEY_PREFIX}${id}`, decision);
    return true;
  } catch {
    return false;
  }
}

export function clearTriageDecision(id: string): boolean {
  try {
    const storage = getStorage();
    if (!storage) return false;
    storage.removeItem(`${TRIAGE_KEY_PREFIX}${id}`);
    return true;
  } catch {
    return false;
  }
}

export function useTriageStorageAvailable(): boolean {
  return useMemo(() => isStorageAvailable(), []);
}
