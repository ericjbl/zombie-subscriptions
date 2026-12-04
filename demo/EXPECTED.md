# Expected results for `sample-transactions.csv`

Range: 12/01/2024 – 11/28/2026 · ~640 rows · MM/DD/YYYY · single Amount column (debits negative, payroll positive).
Use this as the acceptance fixture for the engine (Kiro: turn this into an integration test).

## Active zombies (should be detected)
| Merchant (normalized) | Cadence | Current | Annualized | Signals |
|---|---|---|---|---|
| Ghoulgym Membership | monthly | $39.99 | $479.88 | — |
| Grimoire AI Pro | monthly | $20.00 | $240.00 | — |
| Spectral Photo Editor | monthly | $19.99 | $239.88 | **trial-conversion** ($1.00 trial on 07/05/2026) |
| Cryptflix | monthly | $17.99 | $215.88 | **price-creep** $15.49 → $17.99 since 04/2026 |
| Cauldron Coffee Club | quarterly | $45.00 | $180.00 | — |
| Banshee Music Premium | monthly | $11.99 | $143.88 | **doppelganger** (music) with Howl Radio |
| Howl Radio Plus | monthly | $10.99 | $131.88 | **doppelganger** (music) with Banshee |
| Phantom Cloud 2TB | monthly | $9.99 | $119.88 | — |
| Witchcraft VPN | annual | $89.99 | $89.99 | **annual-ambush** renews ~12/14/2026 |
| Hollow News Digital | monthly | $4.99 | $59.88 | (dates jitter ±2 days — must still detect) |

**Headline: ≈ $1,901.15 / year** across 10 active zombies.

## Laid to rest (detected, inactive)
- Mummy Meal Kit — weekly $64.95, 13 charges 06/02–08/25/2026, then stopped. Lifetime $844.35.

## Recurring essentials (detected, but excluded from the zombie total)
- Ossuary Apartments Rent — monthly $1,850.00 → category `housing`. Should not be in the headline.

## Must NOT be detected
- Moonlight Market (weekly but amounts vary $28–$165)
- Voidlight Electric (monthly but amounts vary $62–$148) — optionally show as "variable bill", never a zombie
- Pumpkin Patch Fuel, restaurants, Bat-Bazaar orders (irregular)
- Costume Corner (2 charges ~1 year apart, $64.50 vs $112.40 — amount variance too high)
- Candlelight Concert Tix (one-off)
- Payroll deposits (credits)
