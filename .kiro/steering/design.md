---
inclusion: fileMatch
fileMatchPattern: "src/{components,features,styles}/**/*"
---

# Design System: "Graveyard Shift"

The theme must *carry meaning*: zombie = forgotten charge, grave = subscription, slaying = cancelling, human = a subscription you actually use.

## Palette (tokens)
| Token | Hex | Use |
|---|---|---|
| `night` | `#0B0F14` | page background |
| `crypt` | `#151B23` | cards, graves |
| `fog` | `#8A96A3` | secondary text |
| `bone` | `#E8E2D4` | primary text |
| `rot` | `#7BC950` | zombie accents, "active" state |
| `blood` | `#C8102E` | destructive "Slay" action, costs |
| `candle` | `#F2A93B` | warnings, signals (price creep, ambush) |
| `spirit` | `#6EC6FF` | savings, positive outcomes, focus rings |

All text/background pairs must pass WCAG AA (4.5:1). Never encode meaning by color alone — pair with icon + label.

## Type
- Display: a spooky-but-legible font (e.g. "Creepster" or "Nosifer") **only** for big headings.
- Body/numbers: a clean sans (e.g. "Inter") with tabular numerals for money.

## Motion
- Zombies "rise" from graves on dashboard load (staggered, ~400ms each).
- Slaying: zombie crumbles to dust, savings counter ticks up.
- Ambient fog drift in background (subtle, low opacity).
- **All motion disabled under `prefers-reduced-motion`**: swap to fades/instant.

## Components
- **Grave card**: tombstone shape; epitaph = merchant; engraved = "$X/mo · since Mar 2025"; zombie peeks above, size scales with annualized cost.
- **Signal badges**: candle-colored chips with icon + short text ("Price crept +$3").
- **Primary CTA**: bone on blood, chunky, slightly irregular edges.
- **Savings meter**: spirit-colored, top of dashboard, always visible.

## Copy voice
Playful, short, never mocking the user about money. E.g. "This one's been feeding on you since 2024." Numbers always literal and exact.
