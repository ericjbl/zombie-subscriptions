import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';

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
  await userEvent.setup().click(screen.getByRole('button', { name: 'Try with sample data' }));
  await screen.findByTestId('headline-total');
}

describe('graveyard semantics', () => {
  it('has one h1, a 10-item grave list, and a main landmark', async () => {
    await openGraveyard();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent(/nothing leaves your device/i);
    const section = screen.getByRole('region', { name: 'Your graveyard' });
    expect(within(section).getAllByRole('listitem', { name: /per year/ })).toHaveLength(10);
  });

  it('names each grave with merchant, cadence and yearly cost', async () => {
    await openGraveyard();
    const grave = screen.getByRole('listitem', {
      name: 'Cryptflix, monthly, $17.99 per charge, $215.88 per year',
    });
    expect(within(grave).getByText(/Price increase/)).toBeInTheDocument();
    expect(within(grave).getByRole('button', { name: /slay cryptflix/i })).toBeInTheDocument();
    expect(within(grave).getByRole('button', { name: /still using cryptflix/i })).toBeInTheDocument();
  });

  it('announces savings politely and hides decorative svgs', async () => {
    await openGraveyard();
    const meter = screen.getByTestId('savings-meter');
    expect(meter).toHaveAttribute('role', 'status');
    expect(meter).toHaveAttribute('aria-live', 'polite');
    expect(meter).toHaveTextContent('Saving $0.00 per year');
    const svgs = document.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
    svgs.forEach((svg) => expect(svg.closest('[aria-hidden="true"]')).not.toBeNull());
  });

  it('has no axe violations (excluding contrast, which jsdom cannot compute)', async () => {
    await openGraveyard();
    const results = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } });
    expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.html}`)).toEqual([]);
  });
});
