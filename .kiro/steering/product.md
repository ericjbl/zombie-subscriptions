---
inclusion: always
---

# Product: Zombie Subscriptions

## One-liner
Drop in a bank or card CSV export and find the recurring charges you forgot about ("zombies") — see what they've cost you, and get exact steps to kill them. Everything runs in the browser; financial data never leaves the device.

## Who it's for
- People who've lost track of subscriptions (streaming, apps, gyms, cloud storage, free trials that converted).
- Not finance nerds. Assume the user has never read a CSV and is mildly anxious about money.

## The problem we solve
Subscriptions are designed to be forgotten. Price creep, trials that silently convert, duplicate services, and annual renewals drain money quietly. Bank apps show transactions, not *patterns*.

## Core user flow (the demo)
1. **Land** → spooky graveyard, one clear CTA: "Unearth your zombies". A "Try with sample data" button for judges.
2. **Upload** a CSV (drag-and-drop). Show a "No data leaves your browser" promise visibly.
3. **Map columns** only if auto-detection fails (date, description, amount).
4. **Graveyard dashboard**: each detected recurring charge rises from a grave. Size/prominence = annualized cost. Headline number: "These zombies cost you $X/year".
5. **Triage** each one: "Still using it" (it becomes human/alive) or "Slay it" (zombie dies).
6. **Slay** → show cancellation steps + a copyable cancellation email/letter, and the "money saved per year" counter ticks up.
7. **Summary**: total yearly savings, exportable checklist.

## Detection signals ("why is this a zombie?")
Every flagged item must explain itself in plain language:
- Recurring cadence (weekly / monthly / quarterly / annual) with N occurrences.
- **Price creep**: amount went up over time ("+$3.00 since March").
- **Trial conversion**: tiny/zero charge followed by full-price recurring charges.
- **Doppelgängers**: multiple services in the same category (e.g. 3 music/video services).
- **Annual ambush**: annual renewal coming up within 30 days.

## Principles
- **Privacy is the pitch.** No network requests with user data. No analytics on transactions. No backend.
- **Spooky but clear.** Theme enhances meaning (zombie = forgotten charge, slaying = cancel). Never let theme hide numbers or actions.
- **Explain, don't accuse.** We flag *likely* subscriptions; the user decides.
- **Accessible.** Keyboard navigable, WCAG AA contrast, `prefers-reduced-motion` respected.

## Out of scope (for the hackathon)
Bank account linking, user accounts, server storage, actually cancelling on the user's behalf.
