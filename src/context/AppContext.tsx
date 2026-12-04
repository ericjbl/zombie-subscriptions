import { useCallback, useMemo, useReducer, type ReactNode } from 'react';
import { parse } from '../engine/parse';
import type { ColumnMapping, ParseResult } from '../engine/types';
import { detect } from '../engine/detect';
import { clearTriageDecision, loadTriageDecisions, saveTriageDecision } from '../hooks/useLocalStorage';
import { AppContext, type AppActions, type AppContextValue } from './appContextValue';
import { derive, initialState, reducer, type Decision } from './appState';

const SAMPLE_URL = `${import.meta.env.BASE_URL}sample-transactions.csv`;

export function AppProvider({ children }: { children: ReactNode }): JSX.Element {
  const [state, dispatch] = useReducer(reducer, initialState);

  const uploadCSV = useCallback((csvText: string, mapping?: ColumnMapping): ParseResult => {
    const result = parse(csvText, mapping);
    if (result.needsMapping || result.transactions.length === 0) return result;
    const ids = detect(result.transactions).map((s) => s.id);
    dispatch({
      type: 'loaded',
      transactions: result.transactions,
      skippedRowCount: result.skippedRowCount,
      decisions: new Map(Object.entries(loadTriageDecisions(ids))),
    });
    return result;
  }, []);

  const loadSampleData = useCallback(async (): Promise<void> => {
    const response = await fetch(SAMPLE_URL);
    if (!response.ok) throw new Error(`Sample data request failed (${response.status})`);
    const result = uploadCSV(await response.text());
    if (result.transactions.length === 0) throw new Error('Sample data had no transactions');
  }, [uploadCSV]);

  const setDecision = useCallback((id: string, decision: Decision | null): void => {
    if (decision) saveTriageDecision(id, decision);
    else clearTriageDecision(id);
    dispatch({ type: 'triage', id, decision });
  }, []);

  const actions = useMemo<AppActions>(
    () => ({
      uploadCSV,
      loadSampleData,
      triageSubscription: setDecision,
      startSlayFlow: (id) => dispatch({ type: 'startSlay', id }),
      cancelSlayFlow: () => dispatch({ type: 'cancelSlay' }),
      confirmSlay: () => {
        if (state.currentSlaySubscription) saveTriageDecision(state.currentSlaySubscription, 'slay');
        dispatch({ type: 'confirmSlay' });
      },
      undoSlay: (id) => setDecision(id, null),
      goToGraveyard: () => dispatch({ type: 'goTo', screen: 'graveyard' }),
      goToSummary: () => dispatch({ type: 'goTo', screen: 'summary' }),
      startOver: () => dispatch({ type: 'reset' }),
    }),
    [uploadCSV, loadSampleData, setDecision, state.currentSlaySubscription],
  );

  const derived = useMemo(() => derive(state), [state]);
  const value = useMemo<AppContextValue>(() => ({ state, derived, actions }), [state, derived, actions]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
