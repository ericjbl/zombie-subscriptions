import { createContext } from 'react';
import type { ColumnMapping, ParseResult } from '../engine/types';
import type { AppState, Decision, Derived } from './appState';

export type AppActions = {
  /** Parses and loads a CSV. Navigates to the graveyard only when transactions were found. */
  uploadCSV: (csvText: string, mapping?: ColumnMapping) => ParseResult;
  loadSampleData: () => Promise<void>;
  /** Records 'keep', or clears the decision with `null`. Slaying goes through startSlayFlow. */
  triageSubscription: (id: string, decision: Decision | null) => void;
  startSlayFlow: (id: string) => void;
  cancelSlayFlow: () => void;
  confirmSlay: () => void;
  /** Un-slays a subscription (removes it from savings). */
  undoSlay: (id: string) => void;
  goToGraveyard: () => void;
  goToSummary: () => void;
  startOver: () => void;
};

export type AppContextValue = { state: AppState; derived: Derived; actions: AppActions };

export const AppContext = createContext<AppContextValue | null>(null);
