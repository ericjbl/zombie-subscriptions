# Kiroween build playbook (deadline: Thu Dec 4, 2:00 PM PT)

Judging: Impact · Kiro usage · Design · Innovation · Presentation (20% each). The Kiro write-up needs to show *depth*, so each step below feeds a section of `docs/KIRO_NOTES.md`. Write notes as you go — a sentence or two, plus screenshots.

## Wed Dec 2 (tonight) — foundation
- [ ] Open this folder in Kiro. Confirm the 4 steering docs load (product, tech, structure always; design on UI files).
- [ ] **Spec**: create spec `zombie-subscriptions` from `docs/spec-seed.md`. Review requirements → design → tasks. Edit at least one thing in each and note *what you changed and why*.
- [ ] In the requirements step, enable **property-based testing** for the detection requirements (cadence, one-offs, order independence, annualized cost).
- [ ] Run the engine tasks (parse, normalize, detect, signals) + tests. Load `demo/sample-transactions.csv` into a test as a fixture; the expected results are in `demo/EXPECTED.md`.

## Thu Dec 3 — build the product
- [ ] **Agent hooks** (Kiro panel → Agent Hooks → describe in plain language):
  1. *On save of `src/engine/**/*.ts`*: run the related tests and fix failures.
  2. *On save of `src/components/**` or `src/features/**`*: check the component against the design steering (contrast, reduced motion, aria labels) and report issues.
  3. *Privacy guard — on save of any `src/**/*.ts(x)`*: flag any `fetch`, `XMLHttpRequest`, `sendBeacon`, or analytics import.
  4. *Write-up log — manual trigger*: append a summary of today's changes to `docs/KIRO_NOTES.md`.
- [ ] **MCP**: add a browser/Playwright MCP server so Kiro can open the running app, screenshot the graveyard, and fix visual issues. Note one bug it caught.
- [ ] **Custom agent**: create a "Design Critic" agent (persona: harsh UI reviewer who knows the design steering). Run it against the dashboard and slay flow.
- [ ] Try **Kiro CLI** for one task (e.g. generating the cancellation-steps data or running the test suite) — note how it differed from the IDE.
- [ ] Try one **Kiro Power** if one fits (e.g. a frontend/testing/deploy power).
- [ ] Run remaining spec tasks: upload → dashboard → triage → slay → summary → polish.
- [ ] Deploy (Vercel or GitHub Pages). Test on phone too.

## Fri Dec 4 morning — ship (submit by ~11 AM PT, not 1:59 PM)
- [ ] Make the GitHub repo public. Confirm LICENSE shows in the About section and `/.kiro` is committed.
- [ ] Record the video (<3 min, YouTube public, no copyrighted music) — script in `docs/VIDEO_SCRIPT.md`.
- [ ] Finish `docs/KIRO_NOTES.md` → paste into the Devpost "how Kiro was used" field.
- [ ] Blog post (mention "Kiroween 2026") → Bonus Blog Prize.
- [ ] Social post starting with `#KiroweenHackathon26` — write it yourself, in your own words.
- [ ] Devpost: category = **Costume Contest**, app URL, repo URL, video URL, bonuses.
