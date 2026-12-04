# Spec seed — paste into Kiro to start the spec

> Open Kiro → Spec → "New spec" → name it `zombie-subscriptions` → paste everything below the line.
> Let Kiro generate requirements.md / design.md / tasks.md, then review and refine each step.

---

Build "Zombie Subscriptions": a fully client-side web app that finds forgotten recurring charges in a bank/card CSV export. Follow the steering docs (product, tech, structure, design) closely.

Key requirements (write them as EARS user stories with acceptance criteria):

1. **CSV import** — User can drag-and-drop or pick a CSV. Auto-detect date/description/amount columns (incl. separate Debit/Credit columns). If detection fails, show a column-mapping step. Handle MM/DD/YYYY, DD/MM/YYYY, ISO dates; `$1,234.56`, negatives, and `(12.99)` amounts. Bad rows are skipped and counted, never crash the app.
2. **Sample data** — "Try with sample data" loads `/sample-transactions.csv` in one click.
3. **Privacy** — No transaction data ever leaves the browser. Visible "Nothing leaves your device" notice. No analytics.
4. **Merchant normalization** — Group charges by merchant despite noise (`CRYPTFLIX*8842 LOS GATOS`, `CRYPTFLIX.COM 0391` → `Cryptflix`).
5. **Cadence detection** — Detect weekly, monthly, quarterly, annual recurring charges with tolerance for date jitter (e.g. monthly = 26–35 day gaps) and small amount variance. Minimum occurrences: weekly 4, monthly 3, quarterly 2, annual 2. One-off purchases are never flagged.
6. **Signals** — For each subscription compute and explain: price creep, trial conversion, doppelgängers (same category), annual ambush (renewal within 30 days of the latest transaction date in the file).
7. **Costs** — For each: current charge, annualized cost, lifetime cost (sum of all occurrences), active/inactive (active if a charge is expected and not overdue by >1.5× cadence).
8. **Graveyard dashboard** — Active subscriptions shown as graves sorted by annualized cost; headline yearly total; inactive ones in a "Laid to rest" section. Recurring essentials (rent/housing, utilities, loans, insurance) are detected but shown separately and excluded from the zombie total. Variable-amount bills (>15% variance from median) are never zombies. Acceptance fixture: `demo/sample-transactions.csv` must produce exactly the results in `demo/EXPECTED.md`.
9. **Triage** — Each grave: "Still using it" or "Slay it". Choices persist in localStorage (choices only, never transactions).
10. **Slay flow** — Shows generic + category-specific cancellation steps and a copyable cancellation email template filled with merchant name and date; savings meter updates.
11. **Summary/export** — Total yearly savings and a downloadable checklist (Markdown or CSV) of slain subscriptions.
12. **Accessibility** — Keyboard operable, AA contrast, screen-reader labels on graves, reduced-motion support.

Design: use the "Graveyard Shift" design steering. Engine must be pure TS in `src/engine/` with unit tests and fast-check property tests (see tech steering for invariants).

Task ordering preference: engine + tests first, then upload, dashboard, triage, slay, summary, then polish/animation, then deploy config.
