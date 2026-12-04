import { useRef, useState, type DragEvent } from 'react';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

type Props = {
  onFile: (file: File) => void;
  onError: (message: string) => void;
  disabled?: boolean;
};

export function validateFile(file: File): string | null {
  if (file.size > MAX_FILE_BYTES) return 'That file is over 10 MB. Export a shorter date range and try again.';
  if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') return 'Please choose a .csv file.';
  return null;
}

export function DropZone({ onFile, onError, disabled = false }: Props): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const accept = (file: File | undefined): void => {
    if (!file) return;
    const problem = validateFile(file);
    if (problem) onError(problem);
    else onFile(file);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    setDragging(false);
    if (!disabled) accept(e.dataTransfer.files[0]);
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={`rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
        dragging ? 'border-spirit bg-crypt' : 'border-fog bg-crypt/60'
      }`}
    >
      <input
        ref={input}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="csv-input"
        onChange={(e) => {
          accept(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="rounded-lg bg-blood px-8 py-4 font-display text-2xl tracking-wide text-bone hover:brightness-110 disabled:opacity-60"
      >
        Unearth your zombies
      </button>
      <p className="mt-4 text-bone">
        {dragging ? 'Drop it here' : 'Drag a bank or card CSV here, or use the button.'}
      </p>
    </div>
  );
}
