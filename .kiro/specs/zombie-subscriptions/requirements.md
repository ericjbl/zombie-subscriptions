# Requirements Document

## Introduction

Zombie Subscriptions is a fully client-side web application that analyzes a user's bank or card CSV export to surface forgotten recurring charges ("zombies"). The app detects subscription patterns, computes their costs, explains why each was flagged, and guides the user through cancelling the ones they no longer want. All processing happens in the browser — no transaction data ever leaves the device.

## Glossary

- **App**: The Zombie Subscriptions client-side web application.
- **Transaction**: A single row from the uploaded CSV, representing one financial charge or credit. Stored as `{ date: string; description: string; amountCents: number }` where debit amounts are positive integers in cents.
- **Merchant**: A normalized business name derived from the raw transaction description (e.g. `CRYPTFLIX*8842 LOS GATOS CA` → `Cryptflix`).
- **Cadence**: The detected billing interval of a subscription — one of `weekly`, `monthly`, `quarterly`, or `annual`.
- **Subscription**: A detected recurring charge group for a single Merchant, with computed Cadence, costs, activity status, and Signals.
- **Zombie**: An active Subscription that is not a Recurring Essential and whose amount does not vary by more than 15% from the median charge.
- **Recurring Essential**: A Subscription in a category that covers housing, utilities, loans, or insurance (e.g. rent, electricity, mortgage). Detected and shown separately; never counted in the zombie headline total.
- **Variable Bill**: A detected recurring merchant whose charge amount varies by more than 15% from the median. Never flagged as a Zombie.
- **Signal**: An explanation attached to a Subscription, one of: `price-creep`, `trial-conversion`, `doppelganger`, or `annual-ambush`.
- **Engine**: The pure TypeScript detection logic in `src/engine/`, containing no React or DOM imports.
- **Graveyard Dashboard**: The main UI screen showing active Zombies as grave cards sorted by annualized cost.
- **Triage**: The user action of marking a Subscription as "Still using it" or "Slay it".
- **Slay Flow**: The screen shown after a user chooses to cancel a Subscription, providing cancellation steps and a copyable email template.
- **Parser**: The CSV parsing module (`src/engine/parse.ts`) that converts raw CSV text into `Transaction[]`.
- **Normalizer**: The merchant normalization module (`src/engine/normalize.ts`).
- **Detector**: The cadence and subscription detection module (`src/engine/detect.ts`).

---

## Requirements

### Requirement 1: CSV Import

**User Story:** As a user, I want to upload my bank or card CSV export by dragging and dropping or picking a file, so that the App can analyze my transactions.

#### Acceptance Criteria

1. WHEN a user drags and drops a CSV file onto the upload zone, THE App SHALL accept the file and begin parsing it.
2. WHEN a user clicks the upload zone, THE App SHALL open a file picker restricted to `.csv` files.
3. WHEN the Parser successfully identifies date, description, and amount columns automatically, THE App SHALL proceed directly to the Graveyard Dashboard without showing a column-mapping step.
4. WHEN the Parser cannot automatically identify the required columns, THE App SHALL display a column-mapping step allowing the user to assign each required column before proceeding.
5. THE Parser SHALL support a single Amount column where debits are negative values (e.g. `-17.99`) and credits are positive.
6. THE Parser SHALL support separate Debit and Credit columns and merge them into a single signed amount per Transaction.
7. THE Parser SHALL parse dates in `MM/DD/YYYY`, `DD/MM/YYYY`, and ISO `YYYY-MM-DD` formats, detecting the format from the data.
8. THE Parser SHALL parse amount strings in formats including `$1,234.56`, `1234.56`, `-17.99`, and `(12.99)` accounting notation.
9. WHEN a CSV row cannot be parsed (missing required fields, unrecognizable date, or unrecognizable amount), THE App SHALL skip that row, increment a skipped-row counter, and continue parsing.
10. WHEN parsing completes with one or more skipped rows, THE App SHALL display the count of skipped rows to the user.
11. THE App SHALL never crash or throw an unhandled error due to malformed CSV content.

---

### Requirement 2: Sample Data

**User Story:** As a user evaluating the App, I want to load sample transaction data in one click, so that I can see the App's capabilities without uploading my own file.

#### Acceptance Criteria

1. THE App SHALL display a "Try with sample data" button on the landing/upload screen.
2. WHEN a user clicks "Try with sample data", THE App SHALL load `/sample-transactions.csv` from the same origin and process it identically to an uploaded file.
3. WHEN the sample data is loaded and processed, THE App SHALL display the Graveyard Dashboard with results matching the fixture defined in `demo/EXPECTED.md`.

---

### Requirement 3: Privacy

**User Story:** As a user, I want assurance that my financial data never leaves my device, so that I can use the App without privacy concerns.

#### Acceptance Criteria

1. THE App SHALL perform all CSV parsing and subscription detection entirely within the browser using client-side code.
2. THE App SHALL never transmit Transaction data via `fetch`, `XMLHttpRequest`, `navigator.sendBeacon`, or any other network mechanism.
3. THE App SHALL display a visible "Nothing leaves your device" notice on the upload screen and the Graveyard Dashboard.
4. THE App SHALL include no third-party analytics scripts that receive Transaction data.
5. WHEN the user's triage choices are persisted, THE App SHALL store only the merchant identifier and the triage decision in `localStorage`, never raw Transaction data.

---

### Requirement 4: Merchant Normalization

**User Story:** As a user, I want charges from the same service grouped together regardless of how my bank labels them, so that I see one entry per subscription instead of many duplicates.

#### Acceptance Criteria

1. THE Normalizer SHALL strip merchant suffixes including location strings (e.g. `LOS GATOS CA`), reference codes (e.g. `*8842`, `.COM`), store numbers (e.g. `#77`), and trailing digits from raw transaction descriptions to produce a canonical Merchant name.
2. THE Normalizer SHALL apply case normalization so that the canonical Merchant name uses title case.
3. WHEN two or more transaction descriptions normalize to the same canonical Merchant, THE Detector SHALL group them as a single Merchant's transaction history.
4. THE Normalizer SHALL produce a canonical Merchant name that is deterministic — the same input description always produces the same output.
5. FOR ALL sets of raw descriptions that belong to the same real-world merchant, the Normalizer SHALL produce an identical canonical name regardless of the order in which the descriptions are processed (order-invariance property).

---

### Requirement 5: Cadence Detection

**User Story:** As a user, I want the App to automatically determine how often each subscription charges me, so that I can see accurate billing frequency and projected costs.

#### Acceptance Criteria

1. THE Detector SHALL classify a Merchant's transaction history as `weekly` WHEN at least 4 charges exist with a median inter-charge gap of 5–10 days.
2. THE Detector SHALL classify a Merchant's transaction history as `monthly` WHEN at least 3 charges exist with a median inter-charge gap of 26–35 days.
3. THE Detector SHALL classify a Merchant's transaction history as `quarterly` WHEN at least 2 charges exist with a median inter-charge gap of 80–100 days.
4. THE Detector SHALL classify a Merchant's transaction history as `annual` WHEN at least 2 charges exist with a median inter-charge gap of 350–380 days.
5. WHEN a Merchant's transaction history does not meet the minimum occurrence threshold for any Cadence, THE Detector SHALL not classify it as a Subscription.
6. WHEN a Merchant's charge amounts vary by more than 15% from the median charge amount, THE Detector SHALL classify the Merchant as a Variable Bill and SHALL NOT flag it as a Zombie.
7. WHEN a Merchant is classified as `monthly` and all charge amounts are within 15% of the median, THE Detector SHALL classify it as a Subscription regardless of minor date jitter of up to ±4 days from the expected billing date.
8. FOR ALL valid Transaction lists, shuffling the order of rows SHALL produce the same set of detected Subscriptions (order-invariance property).
9. FOR ALL Transaction lists where every merchant appears exactly once, THE Detector SHALL return an empty Subscription list (no false positives from one-off purchases).

---

### Requirement 6: Subscription Signals

**User Story:** As a user, I want each detected subscription to explain why it was flagged and whether anything concerning has happened with it, so that I can make informed decisions about keeping or cancelling it.

#### Acceptance Criteria

1. WHEN a Subscription's most recent charge is higher than its earliest charge, THE Detector SHALL attach a `price-creep` Signal containing the original amount in cents, the current amount in cents, and the ISO date of the first increased charge.
2. WHEN a Subscription has an initial charge at least 80% lower than its subsequent median charge followed by charges at the full recurring amount, THE Detector SHALL attach a `trial-conversion` Signal containing the ISO date of the trial charge.
3. WHEN two or more active Subscriptions share the same category (e.g. `music`, `video`, `cloud-storage`), THE Detector SHALL attach a `doppelganger` Signal to each, listing the other merchants in that category.
4. WHEN a Subscription's computed next expected charge date falls within 30 days after the latest transaction date in the file, THE Detector SHALL attach an `annual-ambush` Signal containing the ISO date of the next expected charge, regardless of Cadence.
5. THE Detector SHALL compute Signals only from Transaction data present in the uploaded file; Signals SHALL NOT require external data sources.
6. FOR ALL Subscriptions, THE Detector SHALL attach at most one Signal of each kind (no duplicate Signal kinds per Subscription).

---

### Requirement 7: Cost Computation

**User Story:** As a user, I want to see the current charge amount, projected annual cost, and total amount already spent for each subscription, so that I understand its full financial impact.

#### Acceptance Criteria

1. THE Detector SHALL compute `currentCents` as the most recent charge amount in cents for each Subscription.
2. THE Detector SHALL compute `annualizedCents` as `currentCents` multiplied by the annualization factor for the detected Cadence: `weekly × 52`, `monthly × 12`, `quarterly × 4`, `annual × 1`.
3. THE Detector SHALL compute `lifetimeCents` as the sum of all charge amounts in cents across all occurrences of the Subscription within the uploaded file.
4. THE Detector SHALL mark a Subscription `active: true` WHEN the computed `nextExpected` date is not more than 1.5 cadence-periods overdue relative to the latest transaction date in the file.
5. THE Detector SHALL mark a Subscription `active: false` WHEN the computed `nextExpected` date is more than 1.5 cadence-periods overdue relative to the latest transaction date in the file.
6. THE App SHALL represent all monetary values as integer cents internally and format them as dollars with two decimal places only at the UI rendering layer.
7. FOR ALL detected Subscriptions, `annualizedCents` SHALL equal `currentCents` multiplied by the cadence multiplier, within a rounding tolerance of ±1 cent.

---

### Requirement 8: Graveyard Dashboard

**User Story:** As a user, I want to see all my detected zombie subscriptions displayed as a graveyard, so that I can quickly grasp which ones are costing me the most.

#### Acceptance Criteria

1. THE App SHALL display the Graveyard Dashboard after successful CSV processing.
2. THE App SHALL display active Zombies as grave cards sorted in descending order by `annualizedCents`.
3. THE App SHALL display a headline showing the total annualized cost in dollars across all active Zombies.
4. THE App SHALL display inactive Subscriptions (those with `active: false`) in a separate "Laid to rest" section below the main graveyard.
5. THE App SHALL display Recurring Essentials in a separate "Essentials" section and SHALL exclude their costs from the headline zombie total.
6. THE App SHALL never display a Variable Bill as a Zombie or in the Essentials section; Variable Bills SHALL be displayed in a separate "Variable bills" section or omitted from the main results.
7. WHEN no active Zombies are detected, THE App SHALL display an empty-state message indicating no zombies were found.
8. THE App SHALL display each active Zombie's Merchant name, Cadence, current charge, annualized cost, and any attached Signals.
9. WHEN processed with `demo/sample-transactions.csv`, THE App SHALL display exactly the 10 active Zombies, 1 inactive Subscription, and 1 Recurring Essential specified in `demo/EXPECTED.md`, with the headline total of approximately $1,901.15/year.

---

### Requirement 9: Triage

**User Story:** As a user, I want to mark each subscription as one I'm keeping or one I want to cancel, so that I can focus on the ones I want to get rid of.

#### Acceptance Criteria

1. THE App SHALL display a "Still using it" action and a "Slay it" action on each active Zombie grave card.
2. WHEN a user selects "Still using it" for a Zombie, THE App SHALL visually mark that grave as kept and exclude it from the savings total.
3. WHEN a user selects "Slay it" for a Zombie, THE App SHALL initiate the Slay Flow for that Subscription.
4. THE App SHALL persist each triage decision to `localStorage` using the Subscription's merchant identifier as the key.
5. WHEN the user reloads the App with the same CSV data, THE App SHALL restore previously saved triage decisions from `localStorage`.
6. THE App SHALL never store Transaction data in `localStorage`; only merchant identifiers and triage decisions SHALL be persisted.

---

### Requirement 10: Slay Flow

**User Story:** As a user, I want to see clear cancellation instructions and a pre-filled cancellation email for each subscription I want to cancel, so that I can act on it immediately.

#### Acceptance Criteria

1. WHEN a user initiates the Slay Flow for a Subscription, THE App SHALL display a list of generic cancellation steps applicable to all subscriptions.
2. WHEN a Subscription's category has specific cancellation guidance, THE App SHALL display category-specific cancellation steps in addition to the generic steps.
3. THE App SHALL display a pre-filled cancellation email template containing the Merchant name and the user's most recent charge date.
4. WHEN a user clicks "Copy email", THE App SHALL copy the email template text to the clipboard using the Clipboard API.
5. WHEN a Subscription is marked as slain, THE App SHALL add its `annualizedCents` value to the savings meter total visible on the dashboard.
6. THE App SHALL update the savings meter immediately upon the user confirming the slay action, without requiring a page reload.

---

### Requirement 11: Summary and Export

**User Story:** As a user, I want to see my total projected savings and download a checklist of subscriptions I've decided to cancel, so that I have a record to act on.

#### Acceptance Criteria

1. THE App SHALL display a summary screen or section showing the total annualized savings from all Subscriptions marked as slain.
2. THE App SHALL provide a "Download checklist" action that generates a file containing the list of slain Subscriptions with their Merchant names, Cadences, and annualized costs.
3. WHEN the user triggers "Download checklist", THE App SHALL offer the file in Markdown or CSV format.
4. THE App SHALL generate the checklist file entirely in the browser without transmitting any data to a server.
5. WHEN no Subscriptions have been marked as slain, THE App SHALL display the summary with a $0.00 savings total and disable the "Download checklist" action.

---

### Requirement 12: Accessibility

**User Story:** As a user with accessibility needs, I want to fully operate the App using a keyboard and screen reader, so that I am not excluded from using it.

#### Acceptance Criteria

1. THE App SHALL be fully keyboard-operable: all interactive elements (upload zone, grave cards, triage buttons, copy button, download button) SHALL be reachable and activatable via keyboard alone.
2. THE App SHALL provide ARIA labels or accessible names on all grave cards that convey the Merchant name, Cadence, and annualized cost to screen readers.
3. ALL text and background color pairs in the App SHALL meet WCAG 2.1 Level AA minimum contrast ratio of 4.5:1.
4. THE App SHALL never encode meaning by color alone; every status or signal SHALL be accompanied by a visible text label or icon with an accessible name.
5. WHEN the user's operating system or browser has `prefers-reduced-motion` enabled, THE App SHALL disable or replace all CSS and JavaScript animations with instant transitions or cross-fades.
6. THE App SHALL use semantic HTML elements (headings, lists, buttons, regions) so that the document structure is navigable by screen reader landmark navigation.

---

### Requirement 13: Engine Architecture and Testing

**User Story:** As a developer, I want the detection logic to be a pure TypeScript module with comprehensive tests, so that it is reliable, easy to test, and independent of the UI framework.

#### Acceptance Criteria

1. THE Engine SHALL be implemented in `src/engine/` as pure TypeScript files with no React, DOM, or browser API imports.
2. THE Engine SHALL export a `parse` function that accepts raw CSV text and returns `Transaction[]`.
3. THE Engine SHALL export a `normalize` function that accepts a raw description string and returns a canonical Merchant name string.
4. THE Engine SHALL export a `detect` function that accepts `Transaction[]` and returns `Subscription[]`.
5. EVERY exported Engine function SHALL have at least one Vitest unit test covering its primary behavior and at least one error/edge-case behavior.
6. THE Engine SHALL include fast-check property-based tests verifying: (a) any merchant charged at a monthly interval at least 3 times is detected as monthly; (b) random one-off purchases never produce a Subscription; (c) shuffling input row order never changes the set of detected Subscriptions; (d) `annualizedCents` equals `currentCents` multiplied by the cadence multiplier within ±1 cent.
7. THE Parser SHALL include a round-trip property test: for any `Transaction[]` serialized to CSV and re-parsed, the resulting `Transaction[]` SHALL be equivalent to the original (round-trip property).
