import type { Subscription } from '../../engine/types';
import { buildChecklist } from './checklist';

export function DownloadChecklistButton({ slain }: { slain: Subscription[] }): JSX.Element {
  const download = (): void => {
    const blob = new Blob([buildChecklist(slain)], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zombie-checklist.md';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button
      type="button"
      onClick={download}
      disabled={slain.length === 0}
      className="rounded-lg bg-spirit px-6 py-3 font-semibold text-night disabled:opacity-50"
    >
      Download checklist
    </button>
  );
}
