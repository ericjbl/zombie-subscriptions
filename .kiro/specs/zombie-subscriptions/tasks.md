# Implementation Plan: Zombie Subscriptions

## Overview

This plan implements a client-side web app that analyzes CSV bank statements to detect forgotten recurring charges ("zombies"). The implementation follows a strict engine-first approach: build the pure TypeScript detection engine with comprehensive test coverage, then construct the React UI layer that consumes it.

The engine is deterministic, order-invariant, and operates entirely on structured data with no external dependencies. The UI provides progressive disclosure from upload → graveyard dashboard → triage → cancellation guidance → summary.

## Tasks

### Phase 1: Project Setup and Foundation

- [x] 1. Initialize Vite + React + TypeScript project
  - Set up Vite with React and TypeScript strict mode
  - Configure ESLint with TypeScript rules (no `any`, no default exports except components)
  - Install dependencies: `papaparse`, `@types/papaparse`, `framer-motion`, `vitest`, `fast-check`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`
  - Create `src/engine/`, `src/features/`, `src/components/`, `src/hooks/`, `src/context/`, `src/styles/`, `src/test/` directories
  - Set up Vitest configuration in `vite.config.ts` with jsdom environment
  - Create `src/test/setup.ts` for global test setup
  - _Requirements: 13.1_

- [x] 2. Configure Tailwind CSS with graveyard theme
  - Install Tailwind CSS and configure `tailwind.config.js` with custom colors (night, crypt, fog, bone, rot, blood, candle, spirit)
  - Add custom fonts (Creepster display, Inter body) via Google Fonts
  - Define custom animations (rise, crumble, fog-drift) in Tailwind config
  - Create `src/styles/globals.css` with Tailwind imports and `prefers-reduced-motion` media query
  - Verify WCAG AA contrast ratios for all color pairs (bone-on-night ≥4.5:1, etc.)
  - _Requirements: 12.3, 12.5_

### Phase 2: Engine — Core Types and Parsing

- [x] 3. Define engine data types
  - Create `src/engine/types.ts` with `Transaction`, `Cadence`, `Signal` (discriminated union), `Subscription`, and `ParseResult` types
  - Export all types with explicit TypeScript annotations
  - Ensure `amountCents` is typed as integer (use number with documentation comment)
  - _Requirements: 13.2, 13.3, 13.4_

- [x] 4. Implement CSV parser
  - [x] 4.1 Write `src/engine/parse.ts` with `parse(csvText: string): ParseResult`
    - Use Papa Parse to parse CSV with headers enabled
    - Auto-detect date, description, amount columns via regex matching common headers
    - Detect debit/credit columns vs. single amount column
    - Implement date format detection (MM/DD/YYYY vs DD/MM/YYYY vs ISO) by parsing first 10 rows
    - Implement amount parsing: strip `$`, `,`, handle `(123.45)` accounting notation, convert to integer cents
    - Skip unparseable rows, increment `skippedRowCount`
    - Return `ParseResult` with transactions array, skipped count, and detected formats
    - _Requirements: 1.1, 1.2, 1.5, 1.6, 1.7, 1.8, 1.9_

  - [x]* 4.2 Write unit tests for parse.ts
    - Test parsing CSV with single amount column (negative = debit)
    - Test parsing CSV with separate Debit and Credit columns
    - Test date format detection for MM/DD/YYYY, DD/MM/YYYY, ISO formats
    - Test amount formats: `$1,234.56`, `1234.56`, `-17.99`, `(12.99)`
    - Test skipping invalid rows and returning correct skipped count
    - Test handling empty CSV (returns empty array)
    - Test never throwing on malformed input
    - _Requirements: 1.11, 13.5_

  - [x]* 4.3 Write property test for parse round-trip
    - **Property 1: CSV Parse Round-Trip**
    - **Validates: Requirements 1.5, 1.6, 1.7, 1.8, 13.7**
    - Create `transactionArbitrary` fast-check generator
    - For any Transaction[], serialize to CSV and re-parse → should yield equivalent array
    - _Requirements: 13.6, 13.7_

  - [x]* 4.4 Write property test for parse never throws
    - **Property 2: Parse Never Throws**
    - **Validates: Requirements 1.11**
    - For any arbitrary string, parse() should return valid ParseResult without exception
    - _Requirements: 1.11, 13.6_

  - [x]* 4.5 Write property tests for amount and date parsing
    - **Property 3: Amount String Format Preservation**
    - **Validates: Requirements 1.5, 1.8**
    - For any integer cent value, format and re-parse → should return original value
    - **Property 4: Date Format Round-Trip**
    - **Validates: Requirements 1.7**
    - For any valid date, format in any supported format and re-parse → should return same ISO date
    - **Property 5: Skipped Row Count Accuracy**
    - **Validates: Requirements 1.9**
    - For any mix of valid/invalid rows, skippedRowCount should equal number of invalid rows
    - _Requirements: 13.6_

### Phase 3: Engine — Merchant Normalization

- [x] 5. Implement merchant normalization
  - [x] 5.1 Write `src/engine/normalize.ts` with `normalize(rawDescription: string): string`
    - Strip patterns: location strings (` CA`, ` CA 94025`), reference codes (`*8842`, `.COM`), store numbers (`#77`), trailing digits
    - Trim and collapse whitespace to single spaces
    - Apply title case (capitalize first letter of each word, lowercase rest)
    - Return deterministic canonical merchant name
    - _Requirements: 4.1, 4.2, 4.4_

  - [x]* 5.2 Write unit tests for normalize.ts
    - Test stripping location strings: `"CRYPTFLIX*8842 LOS GATOS CA"` → `"Cryptflix"`
    - Test stripping reference codes: `"MERCHANT*1234"` → `"Merchant"`
    - Test stripping store numbers: `"MERCHANT#77"` → `"Merchant"`
    - Test stripping .COM suffixes: `"SERVICE.COM"` → `"Service"`
    - Test title case output
    - Test determinism (same input → same output)
    - _Requirements: 13.5_

  - [x]* 5.3 Write property tests for normalize
    - **Property 6: Normalize Determinism**
    - **Validates: Requirements 4.4**
    - For any string, normalize twice → should return identical result
    - **Property 7: Normalize Title Case**
    - **Validates: Requirements 4.2**
    - For any string with alphabetic characters, output should be title cased
    - **Property 8: Normalize Order Invariance**
    - **Validates: Requirements 4.5**
    - For any array of descriptions normalizing to same merchant, processing order shouldn't affect canonical name
    - _Requirements: 13.6_

### Phase 4: Engine — Categories and Signals

- [x] 6. Implement category mapping
  - [x] 6.1 Write `src/engine/categories.ts` with `categorize(merchant: string): string` and `isEssential(category: string): boolean`
    - Define `CATEGORY_KEYWORDS` map (music, video, cloud-storage, vpn, fitness, news, software, food, housing, utilities, insurance, loans)
    - Define `ESSENTIAL_CATEGORIES` array (housing, utilities, loans, insurance)
    - Implement keyword matching: lowercase merchant, find first matching category, return 'other' if no match
    - Implement `isEssential()` check
    - _Requirements: 8.5, 8.6_

  - [x]* 6.2 Write unit tests for categories.ts
    - Test mapping known merchants to correct categories
    - Test returning 'other' for unknown merchants
    - Test identifying essential categories
    - Test case-insensitive matching
    - _Requirements: 13.5_

- [x] 7. Implement signal detection
  - [x] 7.1 Write `src/engine/signals.ts` with signal detection functions
    - Implement `detectPriceCreep(occurrences: Transaction[]): Signal | null`
    - Implement `detectTrialConversion(occurrences: Transaction[]): Signal | null`
    - Implement `detectAnnualAmbush(nextExpected: string, latestTransactionDate: string): Signal | null`
    - Each function returns null when signal conditions not met
    - _Requirements: 6.1, 6.2, 6.4_

  - [x]* 7.2 Write unit tests for signals.ts
    - Test price creep detection when last charge > first charge
    - Test trial conversion detection when first charge ≤ 20% of median
    - Test annual ambush detection when nextExpected within 30 days
    - Test returning null when conditions not met
    - Test computing correct from/to/since values
    - _Requirements: 13.5_

### Phase 5: Engine — Subscription Detection

- [x] 8. Implement subscription detection
  - [x] 8.1 Write `src/engine/detect.ts` with `detect(transactions: Transaction[]): Subscription[]`
    - **Step 1**: Group transactions by normalized merchant name
    - **Step 2**: Detect cadence for each merchant (weekly ≥4 occurrences 5-10d, monthly ≥3 occurrences 26-35d, quarterly ≥2 occurrences 80-100d, annual ≥2 occurrences 350-380d)
    - **Step 3**: Check amount variance (>15% → variable bill, exclude from zombies)
    - **Step 4**: Detect signals (price-creep, trial-conversion, doppelganger, annual-ambush)
    - **Step 5**: Compute costs (currentCents, annualizedCents, lifetimeCents, lastCharged, nextExpected, active)
    - **Step 6**: Classify subscription type (essential, variable, zombie)
    - **Step 7**: Generate stable subscription IDs
    - Return array sorted by annualizedCents descending
    - _Requirements: 4.3, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.3, 7.1, 7.2, 7.3, 7.4, 7.5_

  - [x]* 8.2 Write unit tests for detect.ts
    - Test detecting monthly cadence (3+ charges, 26-35 day gaps)
    - Test detecting weekly, quarterly, annual cadences
    - Test rejecting one-off purchases (single charge)
    - Test rejecting irregular charges (gaps outside tolerance)
    - Test classifying variable bills (>15% amount variance)
    - Test computing currentCents, annualizedCents, lifetimeCents correctly
    - Test marking active/inactive based on nextExpected
    - Test grouping by normalized merchant name
    - Test integration: `demo/sample-transactions.csv` → matches `demo/EXPECTED.md` (10 zombies, 1 inactive, 1 essential, ~$1,901.15/year headline)
    - _Requirements: 8.9, 13.5_

  - [x]* 8.3 Write property tests for detect.ts
    - **Property 9: Same-Merchant Grouping**
    - **Validates: Requirements 4.3**
    - For any transactions normalizing to same merchant → should produce one Subscription
    - **Property 10: Detection Order Invariance**
    - **Validates: Requirements 5.8, 13.6**
    - For any Transaction[], shuffling rows → should produce same Subscriptions
    - **Property 11: No False Positives from One-Off Purchases**
    - **Validates: Requirements 5.9, 13.6**
    - For any Transaction[] where each merchant appears once → should return empty array
    - **Property 12: Monthly Cadence Detection**
    - **Validates: Requirements 5.2, 13.6**
    - For any N≥3 charges spaced 28-32 days apart → should detect as monthly
    - **Property 13: Variable Bills Never Flagged as Zombies**
    - **Validates: Requirements 5.6**
    - For any merchant with >15% amount variance → should not be flagged as zombie
    - **Property 14: Annualized Cost Correctness**
    - **Validates: Requirements 7.2, 7.7, 13.6**
    - For any Subscription, annualizedCents = currentCents × multiplier (±1 cent)
    - **Property 15: Lifetime Cost Equals Sum of Occurrences**
    - **Validates: Requirements 7.3**
    - For any Subscription, lifetimeCents = sum of all occurrence amounts
    - **Property 16: Signal Kind Uniqueness**
    - **Validates: Requirements 6.6**
    - For any Subscription, signals array contains at most one of each kind
    - _Requirements: 13.6_

- [x] 9. Checkpoint — Engine complete, all tests passing
  - Ensure all engine unit tests pass
  - Ensure all property-based tests pass (≥100 iterations each)
  - Verify demo/sample-transactions.csv integration test passes
  - Ask user if any questions or adjustments needed before proceeding to UI

### Phase 6: Engine — Cancellation Guidance

- [x] 10. Implement cancellation helpers
  - [x] 10.1 Write `src/engine/cancel.ts` with cancellation functions
    - Implement `getCancellationSteps(category: string): string[]` with generic steps and category-specific overrides (fitness, software)
    - Implement `getCancellationEmail(merchant: string, lastChargedDate: string): string` with pre-filled template
    - _Requirements: 10.1, 10.2, 10.3_

  - [x]* 10.2 Write unit tests for cancel.ts
    - Test returning generic steps for unknown category
    - Test returning category-specific steps for 'fitness' and 'software'
    - Test email template contains merchant name and date
    - Test email template includes current date
    - _Requirements: 13.5_

### Phase 7: App State and Context

- [x] 11. Set up React app structure
  - [x] 11.1 Create app context and state management
    - Create `src/context/AppContext.tsx` with AppState type (transactions, subscriptions, triageDecisions Map, currentScreen, currentSlaySubscription)
    - Implement AppActions: uploadCSV, loadSampleData, triageSubscription, startSlayFlow, confirmSlay, goToSummary
    - Create Provider component with useReducer or useState for state management
    - Compute derived state: zombies, essentials, inactiveSubscriptions, variableBills, slainZombies, totalSavings
    - _Requirements: 8.2, 8.3, 8.5, 8.6, 9.1_

  - [x] 11.2 Create localStorage persistence hook
    - Create `src/hooks/useLocalStorage.ts` for triage decision persistence
    - Implement save/load functions using keys `zombie-triage-${merchantName}`
    - Store only merchant IDs and decisions ('keep' | 'slay'), never Transaction data
    - Handle quota exceeded and unavailable localStorage gracefully
    - _Requirements: 3.5, 9.4, 9.5, 9.6_

  - [x] 11.3 Create clipboard helper hook
    - Create `src/hooks/useClipboard.ts` wrapping Clipboard API
    - Handle clipboard write failures with fallback modal for manual copy
    - _Requirements: 10.4_

### Phase 8: UI — Upload Feature

- [x] 12. Build upload screen and CSV processing UI
  - [x] 12.1 Create UploadScreen component
    - Create `src/features/upload/UploadScreen.tsx` with drag-drop zone and file picker
    - Display "No data leaves your browser" privacy notice prominently
    - Handle file selection, read file as text, call parse() from engine
    - Display skipped row count after successful parse
    - Trigger AppContext uploadCSV action on successful parse
    - Navigate to graveyard screen after processing
    - _Requirements: 1.1, 1.2, 1.10, 3.3_

  - [x] 12.2 Create DropZone component
    - Create `src/features/upload/DropZone.tsx` with drag-drop and click handlers
    - Style with Tailwind graveyard theme
    - Restrict to .csv files in file picker
    - Show hover state during drag-over
    - Handle file size limit (>10MB → error message)
    - _Requirements: 1.1, 1.2_

  - [x] 12.3 Create SampleDataButton component
    - Create `src/features/upload/SampleDataButton.tsx` that fetches `/sample-transactions.csv`
    - Implement loadSampleData action in AppContext (fetch, parse, detect)
    - Handle fetch errors gracefully with error message
    - _Requirements: 2.1, 2.2, 2.3_

  - [x] 12.4 Create ColumnMapper component (conditional)
    - Create `src/features/upload/ColumnMapper.tsx` shown only when auto-detect fails
    - Display dropdowns for user to assign Date, Description, Amount (or Debit/Credit) columns
    - Validate selections before allowing proceed
    - _Requirements: 1.3, 1.4_

### Phase 9: UI — Graveyard Dashboard

- [x] 13. Build graveyard dashboard and subscription display
  - [x] 13.1 Create GraveyardDashboard layout component
    - Create `src/features/graveyard/GraveyardDashboard.tsx` as main results screen
    - Display SavingsMeter as sticky header
    - Display HeadlineTotal for active zombies
    - Render zombie graveyard with GraveCard components sorted by annualizedCents desc
    - Render separate collapsible sections: Essentials, Inactive ("Laid to rest"), Variable Bills
    - Display empty state when no zombies detected
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [x] 13.2 Create SavingsMeter component
    - Create `src/features/graveyard/SavingsMeter.tsx` displaying total savings from slain subscriptions
    - Position as sticky header, update immediately on slay confirmation
    - Animate value changes with counting animation
    - Format as dollars with 2 decimal places
    - _Requirements: 10.6_

  - [x] 13.3 Create HeadlineTotal component
    - Create `src/features/graveyard/HeadlineTotal.tsx` displaying "These zombies cost you $X/year"
    - Compute total from active zombies only (exclude essentials, inactive, variable)
    - Use large display font with graveyard theme styling
    - _Requirements: 8.3_

  - [x] 13.4 Create GraveCard component
    - Create `src/features/graveyard/GraveCard.tsx` displaying single subscription
    - Show Tombstone visual, merchant name, cadence, current charge, annualized cost
    - Display all attached signals with SignalBadge components
    - Include TriageButtons ("Still using it", "Slay it")
    - Apply rise animation on mount (respect prefers-reduced-motion)
    - Provide ARIA labels for screen readers (merchant, cadence, cost)
    - _Requirements: 8.8, 12.2_

  - [x] 13.5 Create Tombstone SVG component
    - Create `src/components/Tombstone.tsx` as reusable SVG graphic
    - Scale size based on annualizedCents (larger = more expensive)
    - Use graveyard theme colors
    - _Requirements: 8.2_

  - [x] 13.6 Create SignalBadge component
    - Create `src/components/SignalBadge.tsx` displaying signal explanations
    - Render signal-specific text: "Price crept up $X since DATE", "Free trial converted on DATE", "Annual renewal in X days", "Similar to OTHER1, OTHER2"
    - Use candle color for badges, ensure WCAG AA contrast
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 12.3_

### Phase 10: UI — Triage and Slay Flow

- [x] 14. Build triage and cancellation flow
  - [x] 14.1 Create TriageButtons component
    - Create `src/features/triage/TriageButtons.tsx` with "Still using it" and "Slay it" buttons
    - Trigger AppContext triageSubscription action on click
    - For "Slay it", trigger startSlayFlow action
    - Persist decision to localStorage via hook
    - Visually mark grave as kept/slain after decision
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

  - [x] 14.2 Create SlayFlowScreen component
    - Create `src/features/slay/SlayFlowScreen.tsx` as dedicated slay flow screen
    - Display currentSlaySubscription summary (merchant, cost, signals recap)
    - Render CancellationSteps component
    - Render EmailTemplate component with copy button
    - Include ConfirmSlayButton that calls confirmSlay action
    - On confirm, increment savings meter and return to dashboard
    - _Requirements: 10.1, 10.2, 10.3, 10.6_

  - [x] 14.3 Create CancellationSteps component
    - Create `src/features/slay/CancellationSteps.tsx` displaying numbered step list
    - Call engine getCancellationSteps(category) to get steps
    - Render as ordered list with checkbox styling
    - _Requirements: 10.1, 10.2_

  - [x] 14.4 Create EmailTemplate component
    - Create `src/features/slay/EmailTemplate.tsx` displaying pre-filled email
    - Call engine getCancellationEmail(merchant, lastChargedDate)
    - Render in copyable text box
    - Include "Copy email" button using useClipboard hook
    - Show success feedback after copy
    - _Requirements: 10.3, 10.4_

### Phase 11: UI — Summary and Export

- [x] 15. Build summary screen and export functionality
  - [x] 15.1 Create SummaryScreen component
    - Create `src/features/summary/SummaryScreen.tsx` showing triage results
    - Display total annual savings from all slain subscriptions
    - Render list of slain subscriptions with names, cadences, annualized costs
    - Include DownloadChecklistButton component
    - Show $0.00 when no subscriptions slain
    - _Requirements: 11.1, 11.5_

  - [x] 15.2 Create DownloadChecklistButton component
    - Create `src/features/summary/DownloadChecklistButton.tsx`
    - Generate Markdown or CSV file client-side with slain subscription list
    - Trigger browser download using blob URL
    - Disable button when no slain subscriptions
    - _Requirements: 11.2, 11.3, 11.4_

### Phase 12: Accessibility and Polish

- [x] 16. Implement accessibility features
  - [x] 16.1 Add keyboard navigation support
    - Ensure all interactive elements (upload zone, grave cards, buttons) are keyboard-reachable with proper tab order
    - Add visible focus indicators with WCAG-compliant contrast
    - Test full flow using keyboard only (Tab, Enter, Space)
    - _Requirements: 12.1_

  - [x] 16.2 Add ARIA labels and semantic HTML
    - Add ARIA labels to all grave cards conveying merchant, cadence, cost
    - Use semantic HTML (headings, lists, buttons, regions)
    - Add landmark roles for screen reader navigation
    - Test with screen reader (VoiceOver/NVDA)
    - _Requirements: 12.2, 12.6_

  - [x] 16.3 Verify color contrast and color-independence
    - Audit all text/background pairs for WCAG AA 4.5:1 ratio
    - Ensure no meaning conveyed by color alone (add text labels/icons)
    - Test with color blindness simulators
    - _Requirements: 12.3, 12.4_

  - [x]* 16.4 Test reduced-motion support
    - Verify prefers-reduced-motion CSS disables animations
    - Test rise, crumble, fog-drift animations replaced with instant/cross-fade transitions
    - _Requirements: 12.5_

### Phase 13: Property-Based Test Infrastructure

- [x]* 17. Set up fast-check test infrastructure
  - [x]* 17.1 Create fast-check arbitraries
    - Create `src/test/arbitraries.ts` with generators: `transactionArbitrary`, `merchantNameArbitrary`, `csvTextArbitrary`
    - Export for reuse across property tests
    - _Requirements: 13.6_

  - [x]* 17.2 Create test fixtures
    - Create `src/test/fixtures.ts` with sample CSV data and expected results
    - Load `demo/sample-transactions.csv` as test fixture
    - Load `demo/EXPECTED.md` as expected output
    - _Requirements: 8.9_

  - [x]* 17.3 Write localStorage property tests
    - **Property 17: localStorage Stores Only Merchant IDs and Decisions**
    - **Validates: Requirements 3.5, 9.6**
    - For any sequence of triage decisions, localStorage contains only merchant IDs and 'keep'/'slay' values
    - **Property 18: Triage Persistence Round-Trip**
    - **Validates: Requirements 9.4, 9.5**
    - For any subscription ID and decision, persist then restore → should yield original decision
    - _Requirements: 13.6_

### Phase 14: Integration and Root Setup

- [x] 18. Wire up root App component and routing
  - [x] 18.1 Create App.tsx with screen router
    - Create `src/App.tsx` wrapping AppProvider
    - Implement simple state machine for screens: 'upload' | 'graveyard' | 'slay' | 'summary'
    - Render UploadScreen, GraveyardDashboard, SlayFlowScreen, or SummaryScreen based on currentScreen
    - Apply global styles and Tailwind classes
    - _Requirements: 8.1_

  - [x] 18.2 Create main.tsx entry point
    - Create `src/main.tsx` mounting App to root element
    - Import global styles
    - Set up React StrictMode
    - _Requirements: 13.1_

  - [x] 18.3 Copy sample CSV to public directory
    - Ensure `demo/sample-transactions.csv` is copied to `public/sample-transactions.csv`
    - Update build config if necessary to include public assets
    - _Requirements: 2.2_

### Phase 15: Animation and Visual Polish

- [x] 19. Add animations and transitions
  - [x] 19.1 Implement grave card animations
    - Apply Framer Motion to GraveCard for rise animation on mount
    - Apply crumble animation when subscription marked as slain
    - Stagger animations for multiple cards (cascade effect)
    - Respect prefers-reduced-motion (instant appearance when enabled)
    - _Requirements: 12.5_

  - [x] 19.2 Add savings meter counting animation
    - Animate totalSavings number counting up when value changes
    - Use Framer Motion animate prop or custom counter hook
    - Smooth easing, 0.6s duration
    - _Requirements: 10.6_

  - [x] 19.3 Create background fog animation
    - Add subtle animated SVG fog effect to background (optional decorative enhancement)
    - Use CSS animation with fog-drift keyframes
    - Low opacity to avoid distraction from content
    - Disable with prefers-reduced-motion
    - _Requirements: 12.5_

### Phase 16: Testing and Quality Assurance

- [x]* 20. Write integration tests for user flows
  - [x]* 20.1 Write E2E upload → graveyard test
    - Upload demo/sample-transactions.csv
    - Assert Graveyard Dashboard renders 10 zombie cards
    - Assert headline total displays ~$1,901.15/year
    - _Requirements: 8.9_

  - [x]* 20.2 Write E2E triage → slay → summary test
    - Upload sample data, triage "Slay it" on Ghoulgym Membership
    - Assert savings meter shows $479.88
    - Navigate to summary, assert savings total correct
    - _Requirements: 10.6, 11.1_

  - [x]* 20.3 Write localStorage persistence test
    - Upload data, triage subscription, reload app
    - Upload same CSV, verify triage decision restored
    - _Requirements: 9.5_

  - [x]* 20.4 Write signal detection integration test
    - Assert Cryptflix has price-creep signal
    - Assert Spectral Photo Editor has trial-conversion signal
    - Assert Banshee and Howl have doppelganger signals
    - Assert Witchcraft VPN has annual-ambush signal
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [ ] 21. Final checkpoint — All features implemented and tested
  - Ensure all integration tests pass
  - Verify accessibility with keyboard navigation and screen reader
  - Test sample data produces exact expected output from demo/EXPECTED.md
  - Ask user if any final adjustments needed before deployment setup

### Phase 17: Deployment Configuration

- [x] 22. Configure build and deployment
  - [x] 22.1 Set up Vite production build config
    - Configure code splitting in `vite.config.ts` (vendor-react, vendor-csv, vendor-motion chunks)
    - Enable sourcemaps for debugging
    - Optimize bundle size
    - _Requirements: 13.1_

  - [x] 22.2 Create Vercel deployment config
    - Create `vercel.json` with security headers (CSP, X-Frame-Options, X-Content-Type-Options, X-XSS-Protection)
    - Configure CSP to block third-party network requests (enforce privacy guarantee)
    - _Requirements: 3.2, 3.4_

  - [x] 22.3 Test production build locally
    - Run `npm run build`, serve dist directory
    - Verify all features work in production build
    - Verify no network calls with transaction data (check Network tab)
    - Verify CSP headers block external requests
    - _Requirements: 3.1, 3.2_

- [x] 23. Create deployment documentation
  - Add deployment instructions to README.md
  - Document Vercel deployment: `vercel --prod`
  - Document GitHub Pages alternative
  - Include privacy verification steps (CSP headers, no network calls)
  - _Requirements: 3.1, 3.2_

## Notes

- **Privacy-first**: Every task involving user data (parsing, detection, triage) must maintain the zero-network-call guarantee. All CSV processing happens client-side via Papa Parse, all state lives in memory or localStorage (triage decisions only), no fetch/XHR/beacon with transaction data.

- **Engine purity**: Tasks 3-10 build a pure TypeScript engine with zero React/DOM imports. This ensures the detection logic is framework-agnostic, fully testable, and can be verified independently before UI integration.

- **Property-based tests marked optional**: All test-related sub-tasks are postfixed with `*` and can be skipped for faster MVP delivery. However, the 18 correctness properties provide high-confidence verification of core invariants (order-invariance, determinism, no false positives) and are strongly recommended.

- **Integration test critical**: Task 8.2 includes integration test against `demo/EXPECTED.md` — this is the acceptance criterion. The app MUST produce exactly 10 active zombies, 1 inactive, 1 essential, with headline total ~$1,901.15/year when processing `demo/sample-transactions.csv`.

- **Accessibility non-negotiable**: Tasks 16.1-16.3 implement WCAG AA compliance, keyboard operability, and screen reader support. These are hard requirements, not polish items.

- **Tailwind configuration first**: Task 2 sets up the complete design system before any UI work begins, ensuring consistent styling and enforced contrast ratios throughout development.

- **Checkpoints for user feedback**: Tasks 9 and 21 are explicit checkpoints where the agent should pause, verify tests pass, and ask if the user wants adjustments before continuing.

- **Deployment last**: Tasks 22-23 configure production build and deployment only after all features and tests are complete, with explicit privacy verification steps.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4.1"] },
    { "id": 3, "tasks": ["4.2", "4.3", "4.4", "4.5"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["5.2", "5.3"] },
    { "id": 6, "tasks": ["6.1", "7.1"] },
    { "id": 7, "tasks": ["6.2", "7.2"] },
    { "id": 8, "tasks": ["8.1"] },
    { "id": 9, "tasks": ["8.2", "8.3"] },
    { "id": 10, "tasks": ["9"] },
    { "id": 11, "tasks": ["10.1"] },
    { "id": 12, "tasks": ["10.2"] },
    { "id": 13, "tasks": ["11.1"] },
    { "id": 14, "tasks": ["11.2", "11.3"] },
    { "id": 15, "tasks": ["12.1", "13.1", "14.1"] },
    { "id": 16, "tasks": ["12.2", "12.3", "12.4", "13.2", "13.3", "13.4"] },
    { "id": 17, "tasks": ["13.5", "13.6", "14.2"] },
    { "id": 18, "tasks": ["14.3", "14.4", "15.1"] },
    { "id": 19, "tasks": ["15.2"] },
    { "id": 20, "tasks": ["16.1", "16.2", "16.3", "16.4", "17.1", "17.2"] },
    { "id": 21, "tasks": ["17.3"] },
    { "id": 22, "tasks": ["18.1"] },
    { "id": 23, "tasks": ["18.2", "18.3"] },
    { "id": 24, "tasks": ["19.1", "19.2", "19.3"] },
    { "id": 25, "tasks": ["20.1", "20.2", "20.3", "20.4"] },
    { "id": 26, "tasks": ["21"] },
    { "id": 27, "tasks": ["22.1"] },
    { "id": 28, "tasks": ["22.2", "22.3", "23"] }
  ]
}
```
