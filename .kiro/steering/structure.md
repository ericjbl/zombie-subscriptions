---
inclusion: always
---

# Project Structure

```
/
├── .kiro/                 # Kiro specs, steering, hooks (never gitignore)
├── demo/                  # sample CSVs used in the demo video and "Try sample data"
├── docs/                  # spec seed, write-up notes
├── public/                # static assets (sample CSV copied here at build)
├── src/
│   ├── engine/            # PURE TS: no React, no DOM
│   │   ├── parse.ts       # CSV rows -> Transaction[]
│   │   ├── normalize.ts   # merchant name normalization
│   │   ├── detect.ts      # Transaction[] -> Subscription[]
│   │   ├── signals.ts     # price creep, trial conversion, doppelgangers, annual ambush
│   │   ├── categories.ts  # keyword -> category map
│   │   ├── cancel.ts      # cancellation steps + letter template
│   │   └── *.test.ts      # unit + property tests next to source
│   ├── components/        # presentational components
│   ├── features/          # upload, graveyard, triage, summary
│   ├── hooks/
│   ├── styles/
│   └── App.tsx
├── LICENSE
└── README.md
```

## Core types (engine)
```ts
type Transaction = { date: string; description: string; amountCents: number }; // debit > 0
type Cadence = 'weekly' | 'monthly' | 'quarterly' | 'annual';
type Signal =
  | { kind: 'price-creep'; fromCents: number; toCents: number; since: string }
  | { kind: 'trial-conversion'; trialDate: string }
  | { kind: 'doppelganger'; category: string; others: string[] }
  | { kind: 'annual-ambush'; renewsOn: string };
type Subscription = {
  id: string; merchant: string; category: string; cadence: Cadence;
  occurrences: Transaction[]; currentCents: number; annualizedCents: number;
  lifetimeCents: number; lastCharged: string; nextExpected: string;
  active: boolean; signals: Signal[];
};
```
