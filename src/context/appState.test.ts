import { describe, expect, it } from 'vitest';
import type { Transaction } from '../engine/types';
import { derive, initialState, reducer, type AppState } from './appState';

const monthly = (desc: string, cents: number): Transaction[] =>
  ['2024-01-05', '2024-02-05', '2024-03-05', '2024-04-05'].map((date) => ({
    date,
    description: desc,
    amountCents: cents,
  }));

function loaded(decisions = new Map<string, 'keep' | 'slay'>()): AppState {
  return reducer(initialState, {
    type: 'loaded',
    transactions: [...monthly('Cryptflix', 1599), ...monthly('Grimoire AI', 2000)],
    skippedRowCount: 2,
    decisions,
  });
}

describe('appState reducer', () => {
  it('loaded detects subscriptions and shows graveyard', () => {
    const s = loaded();
    expect(s.currentScreen).toBe('graveyard');
    expect(s.subscriptions).toHaveLength(2);
    expect(s.skippedRowCount).toBe(2);
    expect(s.asOf).toBe('2024-04-05');
  });

  it('drops restored decisions for unknown ids', () => {
    const s = loaded(new Map([['ghost', 'slay' as const]]));
    expect(s.triageDecisions.size).toBe(0);
  });

  it('startSlay does not record a decision; confirmSlay does', () => {
    const base = loaded();
    const id = base.subscriptions[0].id;
    const slaying = reducer(base, { type: 'startSlay', id });
    expect(slaying.currentScreen).toBe('slay');
    expect(slaying.triageDecisions.has(id)).toBe(false);
    const done = reducer(slaying, { type: 'confirmSlay' });
    expect(done.triageDecisions.get(id)).toBe('slay');
    expect(done.currentScreen).toBe('graveyard');
    expect(done.currentSlaySubscription).toBeNull();
  });

  it('cancelSlay returns without a decision', () => {
    const base = loaded();
    const id = base.subscriptions[0].id;
    const s = reducer(reducer(base, { type: 'startSlay', id }), { type: 'cancelSlay' });
    expect(s.triageDecisions.size).toBe(0);
    expect(s.currentScreen).toBe('graveyard');
  });

  it('triage sets and clears a decision; goTo and reset work', () => {
    const base = loaded();
    const id = base.subscriptions[0].id;
    const kept = reducer(base, { type: 'triage', id, decision: 'keep' });
    expect(kept.triageDecisions.get(id)).toBe('keep');
    expect(reducer(kept, { type: 'triage', id, decision: null }).triageDecisions.size).toBe(0);
    expect(reducer(kept, { type: 'goTo', screen: 'summary' }).currentScreen).toBe('summary');
    expect(reducer(kept, { type: 'reset' })).toBe(initialState);
  });
});

describe('derive', () => {
  it('computes totals and savings from slain zombies only', () => {
    const base = loaded();
    const [a, b] = base.subscriptions;
    const s = reducer(base, { type: 'triage', id: a.id, decision: 'slay' });
    const d = derive(reducer(s, { type: 'triage', id: b.id, decision: 'keep' }));
    expect(d.zombies).toHaveLength(2);
    expect(d.zombieTotalCents).toBe(a.annualizedCents + b.annualizedCents);
    expect(d.slainZombies.map((x) => x.id)).toEqual([a.id]);
    expect(d.totalSavings).toBe(a.annualizedCents);
  });
});
