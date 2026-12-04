import { readFileSync } from 'node:fs';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const CSV = readFileSync('demo/sample-transactions.csv', 'utf8');

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('reduce'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    onchange: null,
    dispatchEvent: () => false,
  }));
  vi.stubGlobal('scrollTo', () => undefined);
  vi.stubGlobal('fetch', vi.fn(async () => new Response(CSV)));
});

async function openGraveyard(): Promise<void> {
  render(<App />);
  expect(screen.getByText(/No data leaves your browser/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Try with sample data' }));
  await screen.findByTestId('headline-total');
}

describe('upload → dashboard → slay → summary', () => {
  it('shows 10 zombies and the expected headline', async () => {
    await openGraveyard();
    expect(screen.getByTestId('headline-total')).toHaveTextContent('$1,901.15');
    const list = screen.getByRole('region', { name: 'Your graveyard' });
    expect(within(list).getAllByRole('heading', { level: 3 })).toHaveLength(10);
    expect(screen.getByText(/Laid to rest \(1\)/)).toBeInTheDocument();
    expect(screen.getByText(/Essentials \(1\)/)).toBeInTheDocument();
  });

  it('slaying a zombie updates the meter, persists, and appears in the summary', async () => {
    await openGraveyard();
    fireEvent.click(screen.getByRole('button', { name: 'Slay Ghoulgym Membership' }));
    expect(await screen.findByRole('heading', { name: /Slay Ghoulgym Membership/ })).toBeInTheDocument();
    const email = screen.getByLabelText('Cancellation email text') as HTMLTextAreaElement;
    expect(email.value).toContain('Ghoulgym Membership');
    fireEvent.click(screen.getByRole('button', { name: /Confirm/ }));
    await waitFor(() => expect(screen.getByTestId('savings-meter')).toHaveTextContent('$479.88'));
    expect(localStorage.getItem('zombie-triage-ghoulgym-membership')).toBe('slay');
    fireEvent.click(screen.getByRole('button', { name: 'See my summary' }));
    expect(await screen.findByTestId('summary-total')).toHaveTextContent('$479.88');
    expect(screen.getByRole('button', { name: 'Download checklist' })).toBeEnabled();
  });

  it('marks a zombie as kept without adding savings', async () => {
    await openGraveyard();
    fireEvent.click(screen.getByRole('button', { name: 'Still using Cryptflix' }));
    expect(screen.getByText(/Kept: you still use it/)).toBeInTheDocument();
    expect(screen.getByTestId('savings-meter')).toHaveTextContent('$0.00');
  });
  it('renders the four detection signals and lists displayed zombie names', async () => {
    await openGraveyard();
    const list = screen.getByRole('region', { name: 'Your graveyard' });
    expect(list).toHaveTextContent(/Price crept up \$2\.50 since/);
    expect(list).toHaveTextContent(/Free trial converted on Jul 5, 2026/);
    expect(list).toHaveTextContent(/Similar to .*Howl Radio.*\(music\)/);
    expect(list).toHaveTextContent(/Similar to .*Banshee Music.*\(music\)/);
    expect(list).toHaveTextContent(/Annual renewal in \d+ days \(Dec 14, 2026\)/);
  });

  it('restores a saved triage decision after the app is reloaded', async () => {
    const first = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try with sample data' }));
    await screen.findByTestId('headline-total');
    fireEvent.click(screen.getByRole('button', { name: 'Still using Cryptflix' }));
    expect(localStorage.getItem('zombie-triage-cryptflix')).toBe('keep');
    first.unmount();

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try with sample data' }));
    await screen.findByTestId('headline-total');
    expect(screen.getByText(/Kept: you still use it/)).toBeInTheDocument();
  });
});
