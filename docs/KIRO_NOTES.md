# How I used Kiro

Zombie Subscriptions was built spec-first in Kiro over three days. Everything referenced below is committed in [`/.kiro`](../.kiro).

## Spec-driven development
- **Workflow:** one feature spec, `zombie-subscriptions`, using Kiro's requirements-first workflow. I wrote a rough seed (`docs/spec-seed.md`) and Kiro grew it into:
  - **requirements.md**: a glossary (Zombie, Recurring Essential, Variable Bill, Signal...) and requirements written as EARS acceptance criteria ("WHEN ... THE App SHALL ...").
  - **design.md**: the architecture, the engine data types, the detection rules and 16 named correctness properties.
  - **tasks.md**: 79 tasks and sub-tasks across 17 phases, each traced back to the requirements it satisfies. Kiro ran them one by one, and the task log (`tasks.meta.json`) records every run.
- **Fixture-first engine:** before writing any detection code, I wrote `demo/EXPECTED.md`, the exact zombies, signals and headline total a correct engine must produce from the sample CSV. Kiro turned it into an integration test (`src/engine/sample.integration.test.ts`), so "done" had an objective definition.
- **Defining terms precisely paid off:** pinning down terms like "Variable Bill" (amount varies by more than 15% from the median) and "Recurring Essential" (rent, utilities, loans, insurance) in the glossary made them testable rules instead of vague ideas. Rent shows up but never inflates the zombie total; a grocery store visited weekly is never flagged.
- **Spec vs. vibe coding:** With vibe coding I would have started with the CSV parser and guessed at the rules. With a spec, I wrote down what "zombie" means first, plus the exact expected result in `demo/EXPECTED.md`. When a rule changed, I changed the requirements and design first, then the tasks. The tests then told me if the code still matched.

## Steering
Four steering docs in `.kiro/steering/`:
- `product.md`, `tech.md` and `structure.md` are **always included**: the product's principles ("Privacy is the pitch", "Explain, don't accuse"), the stack, and the rule that `src/engine/` is pure TypeScript with no React or DOM.
- `design.md` (the "Graveyard Shift" design system: palette tokens, WCAG AA contrast, reduced-motion rules, copy voice) is **included only when a UI file matches** `src/{components,features,styles}/**`. That keeps engine sessions free of design context and UI sessions on-brand.
- **The rule that mattered most:** "the theme must carry meaning" (zombie = forgotten charge, slay = cancel, human = a subscription you still use). It kept the spooky UI from turning into decoration.

## Property-based testing
The design defines 16 correctness properties, implemented with fast-check alongside the unit tests (216 tests total). Examples:
- CSV parse round-trip, and the parser never throws on any input
- Merchant normalization is deterministic and doesn't depend on order
- Shuffling the transactions never changes detection results
- A one-off purchase is never detected as a subscription
- Bills whose amounts swing by more than 15% are never flagged as zombies
- Annualized cost = current charge × the billing-frequency multiplier; lifetime cost = the sum of all charges
- **A failure the property tests caught:** the "variable bills are never flagged" property failed on a bill that alternated between 1000 and 1300. That is a 30% swing, but only 13% from the median, inside the 15% limit. The engine was right and my test generator was too weak. Fixing the generator made the property strict enough to mean something.

## Agent hooks
- **Privacy egress check** (`.kiro/hooks/privacy-egress-check.json`): runs whenever a source or HTML file is saved. It scans for anything that could send data off the device (`fetch` to outside addresses, `sendBeacon`, WebSockets, analytics SDKs, external scripts, fonts or CDNs), reports the line and why it breaks the privacy promise in `product.md`, and suggests a local alternative.
- **What it looks for:** the Google Fonts links in `index.html` break the privacy promise. I added a task to host the fonts myself.

## Kiro Crew
- I used Kiro Crew to review Kiro's uncommitted accessibility work before committing it. It ran the type checker and the full test suite (214 passing), then reported problems ranked by severity. Later I asked it to finish the open tasks: the Vercel config with a Content-Security-Policy, the deploy docs, and a production-build check.
- **What it caught:** the "skip to content" link pointed at `#top`, which didn't exist anywhere. A JavaScript click handler that moved focus to `<main>` was hiding the bug, so the link did nothing for anyone without JavaScript. It also flagged an unnecessary `<nav>` landmark around that single link, which made screen readers announce an extra navigation region.
- It fixed the skip-link target, added accessibility-semantics and color-contrast tests (`src/features/a11y.semantics.test.tsx`, `src/styles/contrast.test.ts`), and committed the result (`d0bac24`).
- The IDE agent built features fast, inside the spec. Crew worked as a second pair of eyes. It ran the checks, listed the problems, and fixed them. It also caught a problem in its own deploy config: a `connect-src 'none'` rule that could block the sample data button, which it changed to `'self'`. I would use the IDE agent to build and Crew to review.

## Pre-existing code disclosure
Libraries only: React, Vite, Tailwind, Papa Parse, Framer Motion, Vitest and fast-check. The sample data was generated for this project.
