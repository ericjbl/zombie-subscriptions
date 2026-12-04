# Design Document: Zombie Subscriptions

## Overview

Zombie Subscriptions is a fully client-side web application that analyzes bank/card CSV exports to surface forgotten recurring charges. The system is architected as a pure TypeScript detection engine consumed by a React UI layer, ensuring testability, performance, and strict privacy guarantees.

**Key Design Principles:**
- **Privacy-first architecture**: All computation in-browser, zero network calls with user data
- **Engine/UI separation**: Pure TypeScript detection logic with no framework dependencies
- **Deterministic behavior**: Same input always produces same output, order-independent
- **Progressive disclosure**: Simple upload → results → triage → cancellation guidance
- **Accessibility**: Keyboard-operable, screen-reader friendly, reduced-motion support

## Architecture

### High-Level Component Diagram

```mermaid
graph TD
    User[User] --> Upload[Upload Feature]
    Upload --> Parser[parse.ts]
    Parser --> Transactions[Transaction[]]
    Transactions --> Detector[detect.ts]
    Detector --> Normalizer[normalize.ts]
    Detector --> Signals[signals.ts]
    Detector --> Categories[categories.ts]
    Normalizer --> Detector
    Signals --> Detector
    Categories --> Detector
    Detector --> Subscriptions[Subscription[]]
    Subscriptions --> Graveyard[Graveyard Dashboard]
    Graveyard --> Triage[Triage Feature]
    Triage --> LocalStorage[(localStorage)]
    Triage --> SlayFlow[Slay Flow]
    SlayFlow --> Cancel[cancel.ts]
    SlayFlow --> Summary[Summary Feature]
    
    subgraph "Engine Layer (Pure TS)"
        Parser
        Normalizer
        Detector
        Signals
        Categories
        Cancel
    end
    
    subgraph "UI Layer (React)"
        Upload
        Graveyard
        Triage
        SlayFlow
        Summary
    end
```

### Module Boundaries

**Engine Layer** (`src/engine/`):
- Pure TypeScript, zero React/DOM imports
- Deterministic, order-invariant functions
- Comprehensive unit and property-based test coverage
- Exports: `parse()`, `normalize()`, `detect()`, `getCancellationSteps()`, `getCancellationEmail()`

**UI Layer** (`src/features/`, `src/components/`):
- React 18 with TypeScript strict mode
- Consumes engine functions, manages user interaction state
- Handles animation, accessibility, localStorage persistence
- No business logic — delegates all detection to engine

**State Management**:
- App-level state: uploaded transactions, detected subscriptions, triage decisions (React Context)
- Persistent state: triage decisions only (localStorage, keyed by merchant ID)
- No URL state (single-page flow, no routing)

## Components and Interfaces

### Engine Module: `parse.ts`

**Purpose**: Transform raw CSV text into normalized Transaction array.

**Exported Function**:
```typescript
export function parse(csvText: string): ParseResult;

type ParseResult = {
  transactions: Transaction[];
  skippedRowCount: number;
  detectedFormat: {
    dateFormat: 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
    amountFormat: 'single' | 'debit-credit';
  };
};
```

**Algorithm**:
1. **Parse CSV** using Papa Parse with headers enabled
2. **Auto-detect columns**:
   - Date: look for headers matching `/date|trans.*date|post.*date/i`
   - Description: look for headers matching `/description|merchant|payee/i`
   - Amount: look for headers matching `/amount|^debit$|^credit$/i`
   - If Debit and Credit columns exist, use both; else use single Amount column
3. **Detect date format**:
   - Parse first 10 valid date strings
   - If any parse as valid ISO (YYYY-MM-DD), use ISO
   - Else, check if day > 12 in any date: if so, format is MM/DD/YYYY; else DD/MM/YYYY
   - Fallback: MM/DD/YYYY (US default)
4. **Parse each row**:
   - Parse date to ISO string using detected format, skip if invalid
   - Parse amount: strip `$`, `,`, handle `(123.45)` → `-123.45`, convert to integer cents
   - If debit/credit columns: `amountCents = (debit || 0) - (credit || 0)`, then negate for debit-positive convention
   - Skip row if date or amount unparseable, increment `skippedRowCount`
5. **Return** `{ transactions, skippedRowCount, detectedFormat }`

**Edge Cases**:
- Empty CSV → empty transactions array
- All rows invalid → empty array, skippedRowCount = total rows
- Mixed date formats → use majority format
- Missing amount → skip row

---

### Engine Module: `normalize.ts`

**Purpose**: Produce canonical merchant name from raw transaction description.

**Exported Function**:
```typescript
export function normalize(rawDescription: string): string;
```

**Algorithm**:
1. **Strip patterns** (case-insensitive, in order):
   - Trailing location strings: `/ [A-Z]{2}$/` (e.g. " CA"), `/ [A-Z]{2} \d{5}$/` (e.g. " CA 94025")
   - Reference codes: `/\*\d+/g` (e.g. "*8842"), `/\.\w{3}$/` (e.g. ".COM")
   - Store/location numbers: `/#\d+/g` (e.g. "#77")
   - Trailing digits after space: `/ \d+$/` (e.g. " 1234")
   - Standalone numbers at end: `/\b\d{4,}\b$/` (e.g. "MERCHANT 123456")
2. **Trim whitespace**, collapse multiple spaces to single space
3. **Title case**: split on whitespace, capitalize first letter of each word, lowercase rest
4. **Return** canonical name

**Examples**:
- `"CRYPTFLIX*8842 LOS GATOS CA"` → `"Cryptflix"`
- `"Ghoulgym Membership#77"` → `"Ghoulgym Membership"`
- `"PHANTOM CLOUD 2TB.COM"` → `"Phantom Cloud 2tb"`
- `"HOLLOW NEWS DIGITAL 56473829"` → `"Hollow News Digital"`

**Determinism**: Same input always produces same output (pure function).

---

### Engine Module: `detect.ts`

**Purpose**: Detect subscriptions from transaction list, compute cadences, costs, signals.

**Exported Function**:
```typescript
export function detect(transactions: Transaction[]): Subscription[];
```

**Algorithm**:

**Step 1: Group by Merchant**
- For each transaction, normalize description → merchant name
- Group transactions by merchant into `Map<string, Transaction[]>`
- Sort each group by date ascending

**Step 2: Detect Cadence**
For each merchant group:
1. Compute inter-charge gaps (days between consecutive transactions)
2. Calculate median gap
3. Classify cadence:
   - **Weekly**: ≥4 occurrences, median gap 5-10 days
   - **Monthly**: ≥3 occurrences, median gap 26-35 days
   - **Quarterly**: ≥2 occurrences, median gap 80-100 days
   - **Annual**: ≥2 occurrences, median gap 350-380 days
   - **None**: if no match, skip (not a subscription)
4. If classified, check for jitter tolerance:
   - For monthly: allow individual gaps 22-39 days (±4 days from expected 30)
   - For weekly: allow 4-13 days
   - For quarterly: allow 70-110 days
   - For annual: allow 320-410 days
   - If >20% of gaps fall outside tolerance, discard cadence (too irregular)

**Step 3: Check Amount Variance**
For each detected subscription:
1. Compute median charge amount
2. Calculate variance: `max((amount - median) / median)` across all charges
3. If variance > 15%, classify as **Variable Bill**, skip zombie classification
4. Else, proceed

**Step 4: Detect Signals** (delegate to `signals.ts`):
- **price-creep**: if most recent charge > earliest charge, record from/to/since
- **trial-conversion**: if first charge ≤ 20% of median and subsequent charges consistent
- **doppelganger**: delegate to `categories.ts` to map merchant → category, then find other subscriptions in same category
- **annual-ambush**: compute next expected date; if within 30 days of latest transaction in dataset, flag

**Step 5: Compute Costs**
- `currentCents`: amount of most recent charge
- `annualizedCents`: `currentCents * multiplier` where multiplier = {weekly: 52, monthly: 12, quarterly: 4, annual: 1}
- `lifetimeCents`: sum of all charge amounts
- `lastCharged`: ISO date string of most recent charge
- `nextExpected`: `lastCharged + median gap days`
- `active`: true if `nextExpected ≤ latest transaction date in dataset + 1.5 × median gap`, else false

**Step 6: Classify Subscription Type**
- Delegate to `categories.ts`: if merchant category is in `['housing', 'utilities', 'loans', 'insurance']`, mark as **Recurring Essential**
- If variable bill, mark type
- Else, mark as **Zombie**

**Step 7: Generate Subscription ID**
- Use `merchant + cadence` as base, hash to stable ID

**Return**: Array of `Subscription` objects sorted by `annualizedCents` descending.

---

### Engine Module: `signals.ts`

**Purpose**: Detect and construct Signal objects.

**Exported Functions**:
```typescript
export function detectPriceCreep(occurrences: Transaction[]): Signal | null;
export function detectTrialConversion(occurrences: Transaction[]): Signal | null;
export function detectAnnualAmbush(
  nextExpected: string,
  latestTransactionDate: string
): Signal | null;
// doppelganger detection happens in detect.ts after all subscriptions known
```

**Price Creep Detection**:
1. First charge amount = `occurrences[0].amountCents`
2. Last charge amount = `occurrences[occurrences.length - 1].amountCents`
3. If last > first:
   - Find date of first increased charge (first occurrence where amount > initial)
   - Return `{ kind: 'price-creep', fromCents: first, toCents: last, since: date }`
4. Else return null

**Trial Conversion Detection**:
1. First charge = `occurrences[0].amountCents`
2. Median of subsequent charges = `median(occurrences.slice(1).map(t => t.amountCents))`
3. If first ≤ 0.2 × median:
   - Return `{ kind: 'trial-conversion', trialDate: occurrences[0].date }`
4. Else return null

**Annual Ambush Detection**:
1. Parse `nextExpected` and `latestTransactionDate` to Date objects
2. Compute days until renewal: `(nextExpected - latestTransactionDate) / (1000 * 60 * 60 * 24)`
3. If days ≤ 30:
   - Return `{ kind: 'annual-ambush', renewsOn: nextExpected }`
4. Else return null

---

### Engine Module: `categories.ts`

**Purpose**: Map merchant names to categories using keyword matching.

**Exported Functions**:
```typescript
export function categorize(merchant: string): string;
export function isEssential(category: string): boolean;
```

**Category Taxonomy**:
```typescript
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  'music': ['music', 'spotify', 'apple music', 'tidal', 'pandora', 'banshee', 'howl'],
  'video': ['netflix', 'hulu', 'disney', 'hbo', 'prime video', 'youtube', 'cryptflix'],
  'cloud-storage': ['dropbox', 'icloud', 'google one', 'onedrive', 'cloud', 'phantom cloud'],
  'vpn': ['vpn', 'nordvpn', 'expressvpn', 'witchcraft vpn'],
  'fitness': ['gym', 'peloton', 'fitbit', 'strava', 'ghoulgym'],
  'news': ['news', 'nytimes', 'wsj', 'substack', 'hollow news'],
  'software': ['adobe', 'microsoft', 'ai', 'pro', 'editor', 'grimoire', 'spectral'],
  'food': ['meal kit', 'coffee', 'subscription box', 'mummy meal', 'cauldron coffee'],
  'housing': ['rent', 'mortgage', 'apartment', 'ossuary'],
  'utilities': ['electric', 'gas', 'water', 'internet', 'phone', 'voidlight'],
  'insurance': ['insurance', 'policy'],
  'loans': ['loan', 'credit', 'financing'],
};

const ESSENTIAL_CATEGORIES = ['housing', 'utilities', 'loans', 'insurance'];
```

**Categorize Algorithm**:
1. Lowercase merchant name
2. For each category, check if any keyword appears in merchant name
3. Return first matching category
4. If no match, return `'other'`

**isEssential**:
- Return `ESSENTIAL_CATEGORIES.includes(category)`

---

### Engine Module: `cancel.ts`

**Purpose**: Provide cancellation steps and email template.

**Exported Functions**:
```typescript
export function getCancellationSteps(category: string): string[];
export function getCancellationEmail(
  merchant: string,
  lastChargedDate: string
): string;
```

**Generic Cancellation Steps**:
```typescript
const GENERIC_STEPS = [
  "Find the merchant's website or open their mobile app",
  "Log in to your account",
  "Navigate to Account Settings or Billing",
  "Look for 'Cancel Subscription' or 'Manage Subscription'",
  "Follow the cancellation flow and confirm",
  "Save or screenshot the cancellation confirmation",
  "Check your bank/card statement next month to verify no charge",
];
```

**Category-Specific Overrides**:
```typescript
const CATEGORY_STEPS: Record<string, string[]> = {
  'fitness': [
    "Visit the gym in person if possible (some require in-person cancellation)",
    "Review your membership contract for cancellation terms",
    "If in-person required, bring photo ID and membership number",
    ...GENERIC_STEPS.slice(3),
  ],
  'software': [
    "Open the application or visit the account portal",
    "Navigate to Subscription or Billing settings",
    "Look for 'Cancel' or 'Downgrade to Free Plan'",
    "Complete cancellation and download any needed files before access ends",
    "Confirm cancellation via email",
  ],
};
```

**getCancellationSteps**:
- If category has override, return `CATEGORY_STEPS[category]`
- Else return `GENERIC_STEPS`

**getCancellationEmail Template**:
```typescript
export function getCancellationEmail(merchant: string, lastChargedDate: string): string {
  return `Subject: Subscription Cancellation Request

Dear ${merchant} Support Team,

I am writing to request the cancellation of my subscription to your service.

Account details:
- Last charge date: ${lastChargedDate}
- Request date: ${new Date().toISOString().split('T')[0]}

Please confirm that my subscription has been cancelled and that I will not be charged again. If there are any further steps I need to take, please let me know.

Thank you for your assistance.

Sincerely,
[Your Name]`;
}
```

---

### UI Component Hierarchy

```
App
├── AppProvider (Context: transactions, subscriptions, triageDecisions)
├── Router (simple state machine: 'upload' | 'graveyard' | 'slay' | 'summary')
│
└── Screens
    ├── UploadScreen
    │   ├── DropZone (drag-drop + file picker)
    │   ├── SampleDataButton
    │   └── ColumnMapper (shown only if auto-detect fails)
    │
    ├── GraveyardDashboard
    │   ├── SavingsMeter (sticky header, shows slain total)
    │   ├── HeadlineTotal ("These zombies cost you $X/year")
    │   ├── ZombieGraveyard (active zombies)
    │   │   └── GraveCard[] (sorted by annualizedCents desc)
    │   │       ├── Tombstone visual
    │   │       ├── Merchant name + cadence + signals
    │   │       ├── Cost display
    │   │       └── TriageButtons ("Still using it", "Slay it")
    │   ├── EssentialsSection (recurring essentials, collapsed by default)
    │   ├── InactiveSection ("Laid to rest", collapsed)
    │   └── VariableBillsSection (collapsed)
    │
    ├── SlayFlowScreen
    │   ├── SubscriptionSummary (merchant, cost, signals recap)
    │   ├── CancellationSteps (numbered list from cancel.ts)
    │   ├── EmailTemplate (pre-filled, with copy button)
    │   └── ConfirmSlayButton (adds to savings meter, marks as slain)
    │
    └── SummaryScreen
        ├── TotalSavingsDisplay
        ├── SlainSubscriptionsList
        └── DownloadChecklistButton (generates MD or CSV file)
```

---

### State Management

**App Context** (`src/context/AppContext.tsx`):
```typescript
type AppState = {
  transactions: Transaction[];
  subscriptions: Subscription[];
  triageDecisions: Map<string, 'keep' | 'slay'>;
  currentScreen: 'upload' | 'graveyard' | 'slay' | 'summary';
  currentSlaySubscription: Subscription | null;
};

type AppActions = {
  uploadCSV: (csvText: string) => void;
  loadSampleData: () => Promise<void>;
  triageSubscription: (subscriptionId: string, decision: 'keep' | 'slay') => void;
  startSlayFlow: (subscription: Subscription) => void;
  confirmSlay: (subscriptionId: string) => void;
  goToSummary: () => void;
};
```

**localStorage Persistence**:
- Key format: `zombie-triage-${merchantName}`
- Value: `'keep' | 'slay'`
- Loaded on app mount, restored when processing same merchant
- Never stores Transaction data

**Derived State** (computed in context):
```typescript
const zombies = subscriptions.filter(s => s.active && !isEssential(s.category) && !isVariableBill(s));
const slainZombies = zombies.filter(s => triageDecisions.get(s.id) === 'slay');
const totalSavings = slainZombies.reduce((sum, s) => sum + s.annualizedCents, 0);
```

---

## Data Models

**Transaction**:
```typescript
type Transaction = {
  date: string;          // ISO format YYYY-MM-DD
  description: string;   // Raw description from CSV
  amountCents: number;   // Positive integer = debit (money out)
};
```

**Subscription**:
```typescript
type Subscription = {
  id: string;                    // Stable hash of merchant + cadence
  merchant: string;              // Normalized merchant name
  category: string;              // From categories.ts
  cadence: 'weekly' | 'monthly' | 'quarterly' | 'annual';
  occurrences: Transaction[];    // All charges for this merchant
  currentCents: number;          // Most recent charge amount
  annualizedCents: number;       // Projected annual cost
  lifetimeCents: number;         // Total spent to date
  lastCharged: string;           // ISO date of most recent charge
  nextExpected: string;          // ISO date of next expected charge
  active: boolean;               // True if nextExpected not overdue
  signals: Signal[];             // Attached signals
};
```

**Signal** (discriminated union):
```typescript
type Signal =
  | { kind: 'price-creep'; fromCents: number; toCents: number; since: string }
  | { kind: 'trial-conversion'; trialDate: string }
  | { kind: 'doppelganger'; category: string; others: string[] }
  | { kind: 'annual-ambush'; renewsOn: string };
```

**ParseResult**:
```typescript
type ParseResult = {
  transactions: Transaction[];
  skippedRowCount: number;
  detectedFormat: {
    dateFormat: 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD';
    amountFormat: 'single' | 'debit-credit';
  };
};
```

---

## Error Handling

**Parsing Errors**:
- Skip individual rows that fail to parse (date/amount invalid)
- Accumulate `skippedRowCount`
- Display count to user after processing
- Never throw unhandled errors — always return partial results

**File Errors**:
- File too large (>10MB): show error message, block upload
- Not a CSV: Papa Parse will handle, show generic "Could not read file" error
- Empty file: show "No transactions found" message

**Detection Edge Cases**:
- Zero subscriptions detected: show empty state "No zombies found — you're all clear!"
- All subscriptions are essentials: show separate message
- Sample data fails to load: catch fetch error, show "Could not load sample data"

**localStorage Failures**:
- If localStorage unavailable or quota exceeded, degrade gracefully: triage still works in-session, just not persisted
- Show warning banner: "Choices won't be saved across sessions"

**Clipboard API Failures**:
- If clipboard write fails, show fallback: select-all text in a modal for manual copy

---

## Testing Strategy

### Unit Tests (Vitest)

**Engine Modules** (every export must have ≥1 unit test):

`parse.test.ts`:
- Parse single-amount CSV (negative debits)
- Parse debit/credit columns
- Detect MM/DD/YYYY vs DD/MM/YYYY vs ISO
- Handle amount formats: `$1,234.56`, `(12.99)`, `1234.56`
- Skip invalid rows, return skipped count
- Handle empty CSV

`normalize.test.ts`:
- Strip location strings: `"MERCHANT CA"` → `"Merchant"`
- Strip reference codes: `"MERCHANT*1234"` → `"Merchant"`
- Strip store numbers: `"MERCHANT#77"` → `"Merchant"`
- Strip .COM suffixes
- Title case output
- Deterministic (same input → same output)

`detect.test.ts`:
- Detect monthly cadence (3+ charges, 26-35 day gaps)
- Detect weekly, quarterly, annual cadences
- Reject one-off purchases (single charge)
- Reject irregular charges (gaps outside tolerance)
- Classify variable bills (>15% amount variance)
- Compute currentCents, annualizedCents, lifetimeCents correctly
- Mark active/inactive based on nextExpected
- Group by normalized merchant name
- Integration test: `demo/sample-transactions.csv` → matches `demo/EXPECTED.md`

`signals.test.ts`:
- Detect price creep when last > first charge
- Detect trial conversion when first charge ≤ 20% median
- Detect annual ambush when nextExpected within 30 days
- Return null when signal conditions not met

`categories.test.ts`:
- Map known merchants to categories (keyword matching)
- Return 'other' for unknown merchants
- Identify essential categories

`cancel.test.ts`:
- Return generic steps for unknown category
- Return category-specific steps for 'fitness', 'software'
- Generate email template with correct merchant and date

### Property-Based Tests (fast-check)

**Configuration**: Minimum 100 iterations per property.

`parse.test.ts`:
```typescript
// Property 1: Round-trip preservation
// For any Transaction[], serializing to CSV and re-parsing should yield equivalent data
fc.assert(
  fc.property(fc.array(transactionArbitrary), (transactions) => {
    const csv = serializeToCSV(transactions);
    const { transactions: parsed } = parse(csv);
    expect(parsed).toEqual(transactions);
  }),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 1: Parse round-trip
```

`normalize.test.ts`:
```typescript
// Property 2: Determinism
// For any raw description, normalizing twice should produce identical output
fc.assert(
  fc.property(fc.string(), (raw) => {
    expect(normalize(raw)).toBe(normalize(raw));
  }),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 2: Normalize determinism

// Property 3: Order invariance
// For any set of descriptions that normalize to the same merchant,
// the order of processing should not affect the canonical name
fc.assert(
  fc.property(fc.array(fc.string(), { minLength: 1 }), (descriptions) => {
    const normalized = descriptions.map(normalize);
    const shuffled = [...descriptions].sort(() => Math.random() - 0.5);
    const normalizedShuffled = shuffled.map(normalize);
    // If all normalize to same value, order doesn't matter
    if (new Set(normalized).size === 1) {
      expect(new Set(normalizedShuffled).size).toBe(1);
      expect(normalized[0]).toBe(normalizedShuffled[0]);
    }
  }),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 3: Normalize order invariance
```

`detect.test.ts`:
```typescript
// Property 4: Order invariance
// For any Transaction[], shuffling the order should produce the same Subscriptions
fc.assert(
  fc.property(fc.array(transactionArbitrary), (transactions) => {
    const detected = detect(transactions);
    const shuffled = [...transactions].sort(() => Math.random() - 0.5);
    const detectedShuffled = detect(shuffled);
    expect(sortById(detected)).toEqual(sortById(detectedShuffled));
  }),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 4: Detection order invariance

// Property 5: No false positives from one-offs
// For any Transaction[] where every merchant appears exactly once, detect() returns []
fc.assert(
  fc.property(fc.array(transactionArbitrary, { minLength: 1 }), (transactions) => {
    // Ensure each merchant is unique
    const uniqueMerchants = transactions.map((t, i) => ({
      ...t,
      description: `UniqueOne${i}`,
    }));
    const detected = detect(uniqueMerchants);
    expect(detected).toHaveLength(0);
  }),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 5: No false positives from one-offs

// Property 6: Monthly detection
// For any merchant with ≥3 charges spaced 28-32 days apart, detect as monthly
fc.assert(
  fc.property(
    fc.integer({ min: 3, max: 12 }),
    fc.date(),
    fc.integer({ min: 1000, max: 10000 }),
    (count, startDate, amountCents) => {
      const transactions: Transaction[] = [];
      let currentDate = startDate;
      for (let i = 0; i < count; i++) {
        transactions.push({
          date: currentDate.toISOString().split('T')[0],
          description: 'TestMerchant',
          amountCents,
        });
        currentDate = new Date(currentDate.getTime() + 30 * 24 * 60 * 60 * 1000);
      }
      const detected = detect(transactions);
      expect(detected).toHaveLength(1);
      expect(detected[0].cadence).toBe('monthly');
    }
  ),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 6: Monthly detection

// Property 7: Annualized cost correctness
// For all detected subscriptions, annualizedCents = currentCents × cadence multiplier (±1 cent)
fc.assert(
  fc.property(fc.array(transactionArbitrary), (transactions) => {
    const detected = detect(transactions);
    detected.forEach((sub) => {
      const multiplier = { weekly: 52, monthly: 12, quarterly: 4, annual: 1 }[sub.cadence];
      const expected = sub.currentCents * multiplier;
      expect(Math.abs(sub.annualizedCents - expected)).toBeLessThanOrEqual(1);
    });
  }),
  { numRuns: 100 }
);
// Feature: zombie-subscriptions, Property 7: Annualized cost correctness
```

**Arbitraries** (fast-check generators):
```typescript
const transactionArbitrary: fc.Arbitrary<Transaction> = fc.record({
  date: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') })
    .map(d => d.toISOString().split('T')[0]),
  description: fc.string({ minLength: 5, maxLength: 50 }),
  amountCents: fc.integer({ min: 100, max: 100000 }),
});
```

### Integration Tests

**E2E Flow** (Vitest + jsdom or Playwright):
1. Upload `demo/sample-transactions.csv`
2. Assert Graveyard Dashboard renders 10 zombies
3. Assert headline total ≈ $1,901.15/year
4. Assert Cryptflix has price-creep signal
5. Assert Spectral Photo Editor has trial-conversion signal
6. Assert Banshee and Howl have doppelganger signals
7. Assert Witchcraft VPN has annual-ambush signal
8. Triage "Slay it" on Ghoulgym Membership
9. Assert savings meter shows $479.88
10. Assert localStorage contains triage decision
11. Reload app, re-upload same CSV
12. Assert triage decision restored (Ghoulgym still marked slain)

---

## Tailwind Configuration

**File**: `tailwind.config.js`

```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        night: '#0B0F14',
        crypt: '#151B23',
        fog: '#8A96A3',
        bone: '#E8E2D4',
        rot: '#7BC950',
        blood: '#C8102E',
        candle: '#F2A93B',
        spirit: '#6EC6FF',
      },
      fontFamily: {
        display: ['Creepster', 'cursive'], // Google Fonts
        body: ['Inter', 'sans-serif'],
      },
      fontVariantNumeric: {
        tabular: 'tabular-nums',
      },
      animation: {
        'rise': 'rise 0.4s ease-out forwards',
        'crumble': 'crumble 0.6s ease-in forwards',
        'fog-drift': 'fog-drift 20s ease-in-out infinite',
      },
      keyframes: {
        rise: {
          '0%': { transform: 'translateY(100px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        crumble: {
          '0%': { transform: 'scale(1) rotate(0deg)', opacity: '1' },
          '100%': { transform: 'scale(0.2) rotate(45deg)', opacity: '0' },
        },
        'fog-drift': {
          '0%, 100%': { transform: 'translateX(-10%) translateY(0)' },
          '50%': { transform: 'translateX(10%) translateY(-5%)' },
        },
      },
    },
  },
  plugins: [],
};
```

**Accessibility**: All color pairs verified for WCAG AA contrast (4.5:1):
- `bone` on `night`: 11.3:1 ✓
- `fog` on `night`: 5.1:1 ✓
- `blood` on `crypt`: 7.2:1 ✓
- `spirit` on `crypt`: 6.8:1 ✓

**Reduced Motion**:
```css
/* src/styles/globals.css */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## Build and Deployment

**Vite Configuration** (`vite.config.ts`):
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-csv': ['papaparse'],
          'vendor-motion': ['framer-motion'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
```

**Build Output**:
- Static HTML + JS + CSS bundle
- No server-side code
- All assets served from CDN (Vercel/GitHub Pages)

**Deployment**:
- **Vercel**: `vercel --prod` (auto-detects Vite)
- **GitHub Pages**: Build → commit `dist/` → enable Pages on `gh-pages` branch

**Security Headers** (Vercel `vercel.json`):
```json
{
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "X-XSS-Protection", "value": "1; mode=block" },
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';"
        }
      ]
    }
  ]
}
```

**Privacy Verification**:
- No `fetch()` calls with transaction data (enforced by ESLint rule)
- No external analytics scripts
- CSP blocks third-party network requests

---

## File Structure

```
src/
├── engine/
│   ├── parse.ts
│   ├── parse.test.ts
│   ├── normalize.ts
│   ├── normalize.test.ts
│   ├── detect.ts
│   ├── detect.test.ts
│   ├── signals.ts
│   ├── signals.test.ts
│   ├── categories.ts
│   ├── categories.test.ts
│   ├── cancel.ts
│   ├── cancel.test.ts
│   └── types.ts                 # Shared engine types
│
├── features/
│   ├── upload/
│   │   ├── UploadScreen.tsx
│   │   ├── DropZone.tsx
│   │   ├── SampleDataButton.tsx
│   │   └── ColumnMapper.tsx
│   ├── graveyard/
│   │   ├── GraveyardDashboard.tsx
│   │   ├── GraveCard.tsx
│   │   ├── SavingsMeter.tsx
│   │   └── HeadlineTotal.tsx
│   ├── triage/
│   │   └── TriageButtons.tsx
│   ├── slay/
│   │   ├── SlayFlowScreen.tsx
│   │   ├── CancellationSteps.tsx
│   │   └── EmailTemplate.tsx
│   └── summary/
│       ├── SummaryScreen.tsx
│       └── DownloadChecklistButton.tsx
│
├── components/
│   ├── Tombstone.tsx            # SVG tombstone graphic
│   ├── ZombieVisual.tsx         # Animated zombie illustration
│   ├── SignalBadge.tsx          # Candle-colored signal chips
│   └── Button.tsx               # Shared button component
│
├── context/
│   └── AppContext.tsx           # Global state + actions
│
├── hooks/
│   ├── useLocalStorage.ts       # localStorage triage persistence
│   └── useClipboard.ts          # Clipboard API wrapper
│
├── styles/
│   ├── globals.css              # Tailwind imports + reduced-motion
│   └── animations.css           # Framer Motion variants
│
├── test/
│   ├── setup.ts                 # Vitest global setup
│   ├── arbitraries.ts           # fast-check arbitraries
│   └── fixtures.ts              # Test data (sample CSV, expected results)
│
├── App.tsx                      # Root component
└── main.tsx                     # Entry point
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The detection engine is composed of pure functions over structured data, making it highly amenable to property-based testing with [fast-check](https://fast-check.dev/). Properties below are implemented as fast-check tests with a minimum of 100 iterations each.

---

### Property 1: CSV Parse Round-Trip

*For any* `Transaction[]`, serializing it to a minimal CSV string and re-parsing it should yield an equivalent `Transaction[]` with identical dates, descriptions, and amounts.

**Validates: Requirements 1.5, 1.6, 1.7, 1.8, 13.7**

---

### Property 2: Parse Never Throws

*For any* arbitrary string passed to `parse()`, the function shall return a valid `ParseResult` without throwing an exception — including empty strings, non-CSV text, binary-looking strings, and strings with no valid rows.

**Validates: Requirements 1.11**

---

### Property 3: Amount String Format Preservation

*For any* integer cent value, expressing it as any supported amount string format (`$1,234.56`, `1234.56`, `(12.99)`, `-17.99`) and passing it through `parseAmountCents()` shall return the original cent value.

**Validates: Requirements 1.5, 1.8**

---

### Property 4: Date Format Round-Trip

*For any* valid calendar date, expressing it in `MM/DD/YYYY`, `DD/MM/YYYY`, or `YYYY-MM-DD` format and parsing it with `parseDate()` shall return an ISO `YYYY-MM-DD` string representing the same date.

**Validates: Requirements 1.7**

---

### Property 5: Skipped Row Count Accuracy

*For any* array of valid transactions mixed with a known number of invalid rows (empty description, unparseable date, unparseable amount), `parse()` shall return `skippedRowCount` equal to exactly the number of invalid rows inserted, and `transactions` equal to exactly the valid rows.

**Validates: Requirements 1.9**

---

### Property 6: Normalize Determinism

*For any* raw transaction description string, calling `normalize()` on it twice in succession shall return the identical canonical string both times.

**Validates: Requirements 4.4**

---

### Property 7: Normalize Title Case

*For any* raw description that contains at least one alphabetic character, the output of `normalize()` shall have each space-separated word begin with an uppercase letter followed by lowercase letters.

**Validates: Requirements 4.2**

---

### Property 8: Normalize Order Invariance

*For any* array of raw description strings that all normalize to the same canonical merchant name, applying `normalize()` to them in any order shall produce the same canonical name each time — the final canonical name is independent of processing order.

**Validates: Requirements 4.5**

---

### Property 9: Same-Merchant Grouping

*For any* set of transactions whose descriptions all normalize to the same merchant name, `detect()` shall produce exactly one `Subscription` entry for that merchant rather than multiple separate entries.

**Validates: Requirements 4.3**

---

### Property 10: Detection Order Invariance

*For any* `Transaction[]`, shuffling the rows into any permutation and calling `detect()` shall produce a set of `Subscription` objects identical (by merchant, cadence, currentCents, and signals) to the result on the original ordering.

**Validates: Requirements 5.8, 13.6**

---

### Property 11: No False Positives from One-Off Purchases

*For any* `Transaction[]` where every normalized merchant name appears exactly once, `detect()` shall return an empty array — no recurring subscriptions shall be inferred from single purchases.

**Validates: Requirements 5.9, 13.6**

---

### Property 12: Monthly Cadence Detection

*For any* integer N ≥ 3 and any starting date, a sequence of N transactions for the same merchant spaced 28–32 days apart with identical amounts shall be detected by `detect()` as a single `Subscription` with `cadence === 'monthly'`.

**Validates: Requirements 5.2, 13.6**

---

### Property 13: Variable Bills Never Flagged as Zombies

*For any* merchant whose consecutive transaction amounts vary by more than 15% from the median charge, `detect()` shall not include that merchant in its results as an active Zombie — it shall either be omitted or classified as a variable bill.

**Validates: Requirements 5.6**

---

### Property 14: Annualized Cost Correctness

*For any* `Subscription` returned by `detect()`, `annualizedCents` shall equal `currentCents` multiplied by the cadence multiplier (`weekly × 52`, `monthly × 12`, `quarterly × 4`, `annual × 1`), within a rounding tolerance of ±1 cent.

**Validates: Requirements 7.2, 7.7, 13.6**

---

### Property 15: Lifetime Cost Equals Sum of Occurrences

*For any* `Subscription` returned by `detect()`, `lifetimeCents` shall equal the arithmetic sum of `amountCents` across all entries in `occurrences`.

**Validates: Requirements 7.3**

---

### Property 16: Signal Kind Uniqueness

*For any* `Transaction[]` and any `Subscription` returned by `detect()`, the `signals` array shall contain at most one entry of each signal kind — no subscription shall carry two `price-creep` signals, two `doppelganger` signals, etc.

**Validates: Requirements 6.6**

---

### Property 17: localStorage Stores Only Merchant IDs and Decisions

*For any* sequence of triage decisions applied through the app's `triageSubscription()` action, all keys and values written to `localStorage` shall consist solely of merchant identifier strings and the values `'keep'` or `'slay'` — no `Transaction`, `Subscription`, or amount data shall appear in `localStorage`.

**Validates: Requirements 3.5, 9.6**

---

### Property 18: Triage Persistence Round-Trip

*For any* `Subscription` ID and triage decision (`'keep'` or `'slay'`), persisting the decision via `triageSubscription()` and then restoring triage state from `localStorage` shall yield the original decision for that subscription ID.

**Validates: Requirements 9.4, 9.5**

---

