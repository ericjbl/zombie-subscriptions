import { ManualCopyModal } from '../../components/ManualCopyModal';
import { getCancellationEmail } from '../../engine/cancel';
import { useClipboard } from '../../hooks/useClipboard';

export function EmailTemplate({ merchant, lastCharged }: { merchant: string; lastCharged: string }): JSX.Element {
  const email = getCancellationEmail(merchant, lastCharged);
  const { copy, copied, fallbackText, closeFallback } = useClipboard();
  return (
    <section aria-labelledby="email-heading">
      <h2 id="email-heading" className="text-xl font-semibold">
        Cancellation email
      </h2>
      <p className="text-fog">Edit the bracketed part, then send it to the merchant&apos;s support address.</p>
      <textarea
        readOnly
        value={email}
        rows={13}
        aria-label="Cancellation email text"
        className="mt-3 w-full rounded border border-fog bg-night p-3 text-sm text-bone"
      />
      <div className="mt-2 flex items-center gap-3">
        <button type="button" onClick={() => void copy(email)} className="rounded bg-spirit px-4 py-2 font-semibold text-night">
          Copy email
        </button>
        <span role="status" className="text-spirit">
          {copied ? '✔ Copied to clipboard' : ''}
        </span>
      </div>
      {fallbackText !== null && <ManualCopyModal text={fallbackText} onClose={closeFallback} />}
    </section>
  );
}
