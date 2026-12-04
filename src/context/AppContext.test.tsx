import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useApp } from '../hooks/useApp';
import { AppProvider } from './AppContext';

vi.mock('../hooks/useLocalStorage', () => ({
  loadTriageDecisions: vi.fn(() => ({})),
  saveTriageDecision: vi.fn(() => true),
  clearTriageDecision: vi.fn(() => true),
}));

const CSV = [
  'Date,Description,Amount',
  '2024-01-05,CRYPTFLIX,-15.99',
  '2024-02-05,CRYPTFLIX,-15.99',
  '2024-03-05,CRYPTFLIX,-15.99',
  '2024-03-10,Corner Cafe,-4.50',
].join('\n');

const wrapper = ({ children }: { children: ReactNode }): JSX.Element => <AppProvider>{children}</AppProvider>;

describe('AppProvider', () => {
  it('uploadCSV detects zombies and moves to graveyard; slay flow saves savings', () => {
    const { result } = renderHook(() => useApp(), { wrapper });
    expect(result.current.state.currentScreen).toBe('upload');
    act(() => {
      result.current.actions.uploadCSV(CSV);
    });
    expect(result.current.state.currentScreen).toBe('graveyard');
    expect(result.current.derived.zombies).toHaveLength(1);
    const id = result.current.derived.zombies[0].id;
    act(() => result.current.actions.startSlayFlow(id));
    expect(result.current.state.currentScreen).toBe('slay');
    act(() => result.current.actions.confirmSlay());
    expect(result.current.derived.totalSavings).toBe(1599 * 12);
  });

  it('stays on upload for a CSV with no transactions', () => {
    const { result } = renderHook(() => useApp(), { wrapper });
    act(() => {
      result.current.actions.uploadCSV('Date,Description,Amount\n');
    });
    expect(result.current.state.currentScreen).toBe('upload');
  });

  it('useApp throws outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useApp())).toThrow(/AppProvider/);
  });
});
