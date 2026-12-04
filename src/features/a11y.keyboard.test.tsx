import { readFileSync } from 'node:fs';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { ManualCopyModal } from '../components/ManualCopyModal';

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

type User = ReturnType<typeof userEvent.setup>;

/** Tabs forward until the target element has focus (bounded so a bad tab order fails fast). */
async function tabTo(user: User, target: HTMLElement): Promise<void> {
  for (let i = 0; i < 80 && document.activeElement !== target; i++) await user.tab();
  expect(target).toHaveFocus();
}

describe('keyboard-only flow', () => {
  it('sample data → graveyard → slay → confirm → graveyard', async () => {
    const user = userEvent.setup();
    render(<App />);

    await tabTo(user, screen.getByRole('button', { name: 'Unearth your zombies' }));
    await tabTo(user, screen.getByRole('button', { name: 'Try with sample data' }));
    await user.keyboard('{Enter}');

    const headline = await screen.findByRole('heading', { level: 1, name: /These zombies cost you/ });
    await waitFor(() => expect(headline).toHaveFocus());

    const slay = screen.getByRole('button', { name: 'Slay Ghoulgym Membership' });
    await tabTo(user, slay);
    await user.keyboard('{Enter}');

    const slayHeading = await screen.findByRole('heading', { level: 1, name: /Slay Ghoulgym Membership/ });
    await waitFor(() => expect(slayHeading).toHaveFocus());

    await tabTo(user, screen.getByRole('button', { name: /Confirm/ }));
    await user.keyboard(' ');

    const back = await screen.findByRole('heading', { level: 1, name: /These zombies cost you/ });
    await waitFor(() => expect(back).toHaveFocus());
    expect(screen.getByTestId('savings-meter')).toHaveTextContent('$479.88');
  });

  it('summary screen heading receives focus', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Try with sample data' }));
    await screen.findByTestId('headline-total');
    const btn = screen.getByRole('button', { name: 'See my summary' });
    await tabTo(user, btn);
    await user.keyboard('{Enter}');
    const heading = await screen.findByRole('heading', { level: 1, name: 'Your summary' });
    await waitFor(() => expect(heading).toHaveFocus());
  });
});

describe('ManualCopyModal', () => {
  it('traps focus, closes on Escape, and restores focus to the trigger', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const { unmount } = render(<ManualCopyModal text="hello" onClose={onClose} />);

    const dialog = screen.getByRole('dialog', { name: 'Copy this by hand' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const close = screen.getByRole('button', { name: 'Close' });
    await user.tab();
    expect(close).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Email text')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();

    unmount();
    expect(trigger).toHaveFocus();
    trigger.remove();
  });
});
