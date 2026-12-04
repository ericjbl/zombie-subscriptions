import { useEffect, useRef, type KeyboardEvent } from 'react';

type Props = { text: string; onClose: () => void };

/** Shown when the Clipboard API fails, so the user can copy by hand. */
export function ManualCopyModal({ text, onClose }: Props): JSX.Element {
  const area = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    area.current?.focus();
    area.current?.select();
    return () => trigger?.focus?.();
  }, []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = dialog.current?.querySelectorAll<HTMLElement>('textarea, button:not(:disabled)');
    if (!items || items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-copy-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-night/80 p-4"
      onKeyDown={onKeyDown}
    >
      <div className="w-full max-w-xl rounded-lg border border-fog bg-crypt p-5">
        <h2 id="manual-copy-title" className="text-lg font-semibold">
          Copy this by hand
        </h2>
        <p className="mt-1 text-sm text-fog">Your browser blocked automatic copying. The text is selected. Press Ctrl+C or Cmd+C.</p>
        <textarea
          ref={area}
          readOnly
          value={text}
          rows={10}
          aria-label="Email text"
          className="mt-3 w-full rounded border border-fog bg-night p-3 text-sm text-bone"
        />
        <button type="button" onClick={onClose} className="mt-3 rounded bg-blood px-4 py-2 font-semibold text-bone">
          Close
        </button>
      </div>
    </div>
  );
}
