import { isEssential } from '../engine/categories';
import { detect, isZombie, latestTransactionDate } from '../engine/detect';
import type { Subscription, Transaction } from '../engine/types';
import type { TriageDecision } from '../hooks/useLocalStorage';

export type Decision = TriageDecision;

export type Screen = 'upload' | 'graveyard' | 'slay' | 'summary';

export type AppState = {
  transactions: Transaction[];
  subscriptions: Subscription[];
  /** Latest transaction date in the data; "today" for renewal countdowns. */
  asOf: string | null;
  skippedRowCount: number;
  triageDecisions: Map<string, Decision>;
  currentScreen: Screen;
  currentSlaySubscription: string | null;
};

export type Action =
  | { type: 'loaded'; transactions: Transaction[]; skippedRowCount: number; decisions: Map<string, Decision> }
  | { type: 'triage'; id: string; decision: Decision | null }
  | { type: 'startSlay'; id: string }
  | { type: 'cancelSlay' }
  | { type: 'confirmSlay' }
  | { type: 'goTo'; screen: Screen }
  | { type: 'reset' };

export const initialState: AppState = {
  transactions: [],
  subscriptions: [],
  asOf: null,
  skippedRowCount: 0,
  triageDecisions: new Map(),
  currentScreen: 'upload',
  currentSlaySubscription: null,
};

function withDecision(map: Map<string, Decision>, id: string, decision: Decision | null): Map<string, Decision> {
  const next = new Map(map);
  if (decision) next.set(id, decision);
  else next.delete(id);
  return next;
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'loaded': {
      const subscriptions = detect(action.transactions);
      const ids = new Set(subscriptions.map((s) => s.id));
      const decisions = new Map([...action.decisions].filter(([id]) => ids.has(id)));
      return {
        ...initialState,
        transactions: action.transactions,
        subscriptions,
        asOf: latestTransactionDate(action.transactions),
        skippedRowCount: action.skippedRowCount,
        triageDecisions: decisions,
        currentScreen: 'graveyard',
      };
    }
    case 'triage':
      return { ...state, triageDecisions: withDecision(state.triageDecisions, action.id, action.decision) };
    case 'startSlay':
      return { ...state, currentSlaySubscription: action.id, currentScreen: 'slay' };
    case 'cancelSlay':
      return { ...state, currentSlaySubscription: null, currentScreen: 'graveyard' };
    case 'confirmSlay': {
      if (!state.currentSlaySubscription) return state;
      return {
        ...state,
        triageDecisions: withDecision(state.triageDecisions, state.currentSlaySubscription, 'slay'),
        currentSlaySubscription: null,
        currentScreen: 'graveyard',
      };
    }
    case 'goTo':
      return { ...state, currentScreen: action.screen };
    case 'reset':
      return initialState;
  }
}

export type Derived = {
  zombies: Subscription[];
  essentials: Subscription[];
  inactiveSubscriptions: Subscription[];
  slainZombies: Subscription[];
  /** Sum of annualized cents of every active zombie. */
  zombieTotalCents: number;
  totalSavings: number;
};

export function derive(state: AppState): Derived {
  const { subscriptions, triageDecisions } = state;
  const zombies = subscriptions.filter(isZombie);
  const essentials = subscriptions.filter((s) => isEssential(s.category));
  const inactiveSubscriptions = subscriptions.filter((s) => !s.active && !isEssential(s.category));
  const slainZombies = zombies.filter((s) => triageDecisions.get(s.id) === 'slay');
  return {
    zombies,
    essentials,
    inactiveSubscriptions,
    slainZombies,
    zombieTotalCents: zombies.reduce((sum, s) => sum + s.annualizedCents, 0),
    totalSavings: slainZombies.reduce((sum, s) => sum + s.annualizedCents, 0),
  };
}
