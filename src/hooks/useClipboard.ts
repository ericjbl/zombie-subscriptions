import { useCallback, useEffect, useRef, useState } from 'react';

export type ClipboardState = {
  copy: (text: string) => Promise<void>;
  copied: boolean;
  /** Set when the Clipboard API failed; the UI shows a manual-copy modal. */
  fallbackText: string | null;
  closeFallback: () => void;
};

export function useClipboard(): ClipboardState {
  const [copied, setCopied] = useState(false);
  const [fallbackText, setFallbackText] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async (text: string): Promise<void> => {
    try {
      if (!navigator.clipboard) throw new Error('Clipboard API unavailable');
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
      setFallbackText(text);
    }
  }, []);

  const closeFallback = useCallback(() => setFallbackText(null), []);
  return { copy, copied, fallbackText, closeFallback };
}
