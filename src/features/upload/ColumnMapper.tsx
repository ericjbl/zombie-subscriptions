import { useState, type FormEvent } from 'react';
import type { ColumnMapping } from '../../engine/types';

type Props = { headers: string[]; onSubmit: (mapping: ColumnMapping) => void; onCancel: () => void };
type Mode = 'single' | 'split';

const selectClass = 'mt-1 block w-full rounded border border-fog bg-night p-2 text-bone';

export function buildMapping(
  mode: Mode,
  v: { date: string; description: string; amount: string; debit: string; credit: string },
): ColumnMapping | null {
  if (!v.date || !v.description) return null;
  if (mode === 'single') return v.amount ? { date: v.date, description: v.description, amount: v.amount } : null;
  if (!v.debit || !v.credit || v.debit === v.credit) return null;
  return { date: v.date, description: v.description, debit: v.debit, credit: v.credit };
}

export function ColumnMapper({ headers, onSubmit, onCancel }: Props): JSX.Element {
  const [mode, setMode] = useState<Mode>('single');
  const [v, setV] = useState({ date: '', description: '', amount: '', debit: '', credit: '' });
  const mapping = buildMapping(mode, v);

  const field = (key: keyof typeof v, label: string): JSX.Element => (
    <label className="block">
      {label}
      <select className={selectClass} value={v[key]} onChange={(e) => setV({ ...v, [key]: e.target.value })}>
        <option value="">Choose a column…</option>
        {headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </label>
  );

  const submit = (e: FormEvent): void => {
    e.preventDefault();
    if (mapping) onSubmit(mapping);
  };

  return (
    <form onSubmit={submit} className="space-y-4 rounded-xl border border-fog bg-crypt p-6 text-left">
      <h2 className="text-xl font-semibold">Help us read your file</h2>
      <p className="text-fog">We couldn&apos;t tell which columns are which. Pick them below.</p>
      {field('date', 'Date')}
      {field('description', 'Description')}
      <fieldset>
        <legend className="mb-1">How are amounts stored?</legend>
        <label className="mr-4">
          <input type="radio" name="amount-mode" checked={mode === 'single'} onChange={() => setMode('single')} /> One Amount column
        </label>
        <label>
          <input type="radio" name="amount-mode" checked={mode === 'split'} onChange={() => setMode('split')} /> Separate Debit and Credit
        </label>
      </fieldset>
      {mode === 'single' ? (
        field('amount', 'Amount')
      ) : (
        <>
          {field('debit', 'Debit (money out)')}
          {field('credit', 'Credit (money in)')}
        </>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!mapping}
          className="rounded bg-blood px-5 py-2 font-semibold text-bone disabled:opacity-50"
        >
          Continue
        </button>
        <button type="button" onClick={onCancel} className="rounded border border-fog px-5 py-2">
          Cancel
        </button>
      </div>
    </form>
  );
}
