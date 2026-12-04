---
inclusion: always
---

# Tech Stack & Conventions

## Stack
- **Vite + React 18 + TypeScript** (strict mode).
- **Tailwind CSS** for styling; design tokens defined in `tailwind.config` (see `design.md` steering).
- **Papa Parse** for CSV parsing (in-browser).
- **Framer Motion** for animation (must honor `prefers-reduced-motion`).
- **Vitest** for unit tests, **fast-check** for property-based tests.
- Deploy: static build to Vercel or GitHub Pages. No server.

## Hard rules
- **No network calls with transaction data.** No fetch/XHR/beacon of user data, ever. No third-party analytics.
- The detection engine is **pure TypeScript with zero React imports**, in `src/engine/`. UI consumes it.
- Money is handled in **integer cents**, never floats. Format only at the UI edge.
- Dates parsed to ISO `YYYY-MM-DD`; handle `MM/DD/YYYY`, `DD/MM/YYYY` (detect by data), and ISO.
- Amounts: handle negative-for-debit, positive-for-debit with separate Debit/Credit columns, `$1,234.56`, `(12.99)` accounting negatives.
- Every engine function has unit tests; core detection invariants have property-based tests.

## Code style
- Functional, small pure functions. Prefer explicit types on exported functions.
- No `any`. No default exports except React page components.
- Components in PascalCase files; hooks start with `use`.
- Keep components under ~150 lines; extract when larger.

## Testing priorities
1. Engine: parsing, merchant normalization, cadence detection, price creep, trial conversion.
2. Property tests (examples of invariants):
   - Any merchant charged on a ~monthly interval ≥3 times is detected as monthly.
   - Random one-off purchases never produce a subscription.
   - Shuffling input row order never changes detection results.
   - Annualized cost = per-charge amount × cadence multiplier (within rounding).
3. UI: smoke tests for upload → dashboard → slay flow.
