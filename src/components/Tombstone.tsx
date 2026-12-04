export type TombstoneState = 'zombie' | 'kept' | 'slain';

type Props = {
  annualizedCents: number;
  state?: TombstoneState;
};

/** Height in px: 72 for tiny charges up to 128 at $600+/year. */
export function tombstoneHeight(annualizedCents: number): number {
  const ratio = Math.min(1, Math.max(0, annualizedCents / 60000));
  return Math.round(72 + ratio * 56);
}

/** Decorative graphic. The card text carries all meaning. */
export function Tombstone({ annualizedCents, state = 'zombie' }: Props): JSX.Element {
  const height = tombstoneHeight(annualizedCents);
  const width = Math.round(height * 0.8);
  const head = state === 'kept' ? '#E8C9A0' : '#7BC950';
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={width}
      height={height}
      viewBox="0 0 80 100"
      className="shrink-0"
    >
      <path d="M12 98 V42 a28 28 0 0 1 56 0 V98 Z" fill="#2A333E" stroke="#8A96A3" strokeWidth="2" />
      <text x="40" y="70" textAnchor="middle" fontSize="12" fill="#8A96A3" fontFamily="Inter, sans-serif">
        RIP
      </text>
      {state !== 'slain' && (
        <g>
          <circle cx="40" cy="22" r="15" fill={head} stroke="#0B0F14" strokeWidth="2" />
          <circle cx="34" cy="20" r="3" fill="#0B0F14" />
          <circle cx="46" cy="20" r="3" fill="#0B0F14" />
          {state === 'kept' ? (
            <path d="M33 27 q7 7 14 0" stroke="#0B0F14" strokeWidth="2" fill="none" />
          ) : (
            <path d="M33 29 h14" stroke="#0B0F14" strokeWidth="2" />
          )}
        </g>
      )}
      {state === 'slain' && <path d="M22 98 q18 -10 36 0" stroke="#8A96A3" strokeWidth="2" fill="none" />}
    </svg>
  );
}
