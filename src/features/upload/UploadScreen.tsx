import { useState } from 'react';
import type { ColumnMapping } from '../../engine/types';
import { useApp } from '../../hooks/useApp';
import { ColumnMapper } from './ColumnMapper';
import { DropZone } from './DropZone';
import { SampleDataButton } from './SampleDataButton';

type Pending = { text: string; headers: string[] };

export default function UploadScreen(): JSX.Element {
  const { actions } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const run = (text: string, mapping?: ColumnMapping): void => {
    const result = actions.uploadCSV(text, mapping);
    if (result.needsMapping) {
      setPending({ text, headers: result.headers ?? [] });
      setError(null);
    } else if (result.transactions.length === 0) {
      setError(
        `We couldn't find any transactions in that file${
          result.skippedRowCount ? ` (${result.skippedRowCount} rows skipped)` : ''
        }. Check that it's a bank or card export.`,
      );
    }
  };

  const onFile = async (file: File): Promise<void> => {
    setBusy(true);
    setError(null);
    try {
      run(await file.text());
    } catch {
      setError('We could not read that file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center gap-6 px-4 py-16 text-center">
      <h1 tabIndex={-1} className="outline-none font-display text-5xl tracking-wide text-rot md:text-6xl">Zombie Subscriptions</h1>
      <p className="max-w-xl text-lg">
        Drop in a bank or card CSV and we&apos;ll dig up the recurring charges you forgot about, then show you how to
        cancel them.
      </p>
      {pending ? (
        <ColumnMapper
          headers={pending.headers}
          onSubmit={(mapping) => run(pending.text, mapping)}
          onCancel={() => setPending(null)}
        />
      ) : (
        <div className="w-full space-y-4">
          <DropZone onFile={(f) => void onFile(f)} onError={setError} disabled={busy} />
          <SampleDataButton onError={setError} />
        </div>
      )}
      {error && (
        <p role="alert" className="rounded border border-blood bg-crypt px-4 py-3 text-bone">
          ⚠ {error}
        </p>
      )}
      <p className="rounded-lg border border-spirit bg-crypt px-4 py-3 text-spirit">
        🔒 No data leaves your browser. Your file is read on this device and never uploaded.
      </p>
    </div>
  );
}
