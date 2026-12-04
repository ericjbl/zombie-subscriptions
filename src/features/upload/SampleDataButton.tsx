import { useState } from 'react';
import { useApp } from '../../hooks/useApp';

export function SampleDataButton({ onError }: { onError: (message: string | null) => void }): JSX.Element {
  const { actions } = useApp();
  const [loading, setLoading] = useState(false);

  const load = async (): Promise<void> => {
    setLoading(true);
    onError(null);
    try {
      await actions.loadSampleData();
    } catch {
      onError('Could not load the sample data. Check your connection and try again.');
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void load()}
      disabled={loading}
      className="rounded-lg border-2 border-spirit px-6 py-3 font-semibold text-bone hover:bg-crypt disabled:opacity-60"
    >
      {loading ? 'Digging…' : 'Try with sample data'}
    </button>
  );
}
