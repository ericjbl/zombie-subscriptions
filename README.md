# 🧟 Zombie Subscriptions

**Find the subscriptions that are quietly feeding on your bank account — and slay them.**

Drop in a bank or card CSV export. Zombie Subscriptions finds recurring charges you forgot about, shows what each has cost you so far, flags price creep, converted free trials, duplicate services and upcoming annual renewals — then gives you the steps (and a ready-to-send email) to cancel.

🔒 **Everything runs in your browser. Your transactions never leave your device.**

Built for [Kiroween 2026](https://kiroween.devpost.com/) · Category: Costume Contest

- **Live demo:** https://zombie-subscriptions.vercel.app
- **Video:** https://youtu.be/_mgRZwxJ8yE

## Try it
Click **"Try with sample data"** on the home page, or export a CSV from your bank and drop it in.

## Run locally
```bash
npm install
npm run dev     # http://localhost:5173
npm test        # unit + property-based tests
```

## How it works
All the logic lives in a pure TypeScript engine (`src/engine/`, no React or DOM), so it's fully unit- and property-tested:

1. **Parse**: Papa Parse reads the CSV in the browser. Date, description and amount columns are detected automatically; if that fails, you map them yourself. A single signed Amount column and separate Debit/Credit columns are both supported.
2. **Normalize**: raw descriptions like `CRYPTFLIX*8842 LOS GATOS CA` become a clean merchant name (`Cryptflix`).
3. **Detect cadence**: each merchant's charges are grouped and the gaps between them checked against weekly, monthly, quarterly and annual windows, with tolerance for date jitter. One-off purchases and bills that vary a lot (groceries, electricity) are filtered out. Rent, utilities, loans and insurance are shown separately and never counted as zombies.
4. **Signals**: each zombie explains itself: **price creep**, **trial conversion** (a tiny charge followed by full price), **doppelgängers** (two services in the same category) and **annual ambush** (a yearly renewal coming up within 30 days).
5. **Costs**: current charge, annualized cost and lifetime cost, which feed the headline total and the savings meter.

Slaying a zombie gives you cancellation steps and a ready-to-send cancellation email. Your keep/slay decisions are stored only in `localStorage`.

## Built with Kiro
Specs, steering, hooks and more live in [`/.kiro`](.kiro). See [`docs/KIRO_NOTES.md`](docs/KIRO_NOTES.md) for the full write-up.

## License
[MIT](LICENSE)

## Deploy

### Vercel

```bash
npm run build
vercel --prod
```

`vercel.json` sets the security headers. The Content-Security-Policy uses `connect-src 'self'`, so the page can only call its own origin (the sample CSV loads from there). It only allows Google Fonts for styles and fonts.

### GitHub Pages

GitHub Pages cannot set headers. Build with `npm run build`, then publish the `dist` folder. If the site is served from a sub-path, set `base` in `vite.config.ts`. The privacy guarantee still holds, but the CSP does not apply.

### Check privacy

1. Open the deployed site with DevTools open on the Network tab.
2. Upload `demo/sample-transactions.csv`.
3. Confirm no request is sent after the page loads. Only the font files load.
4. Run `curl -sI <your-url>` and confirm the `Content-Security-Policy` header has `connect-src 'self'`.
