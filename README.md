# LARP OR LEGIT — The Receipts Game

**Live app:** https://larp-or-legit.netlify.app
**Hackathon:** LARPATHON — *The More You LARP, The Less You LARP* (6-hour sprint)

> Read the pitch. Flip the receipts. Pin the smoking gun. Call it before 6 PM.

![LARP or LEGIT gameplay: flip receipts, pin the smoking gun, call LARP or LEGIT, read the reveal](docs/demo-loop.gif)

**Judge quickstart**

- Open https://larp-or-legit.netlify.app and press **Start a shift**. The first case is instant; AI pitches fill later slots while you play.
- **Keys:** `1` `2` `3` = conviction 1×–3×, `L` = LEGIT, `P` = LARP, `Enter` = next pitch, `Esc` = pause. Flip receipts with the mouse; each flip costs 3 seconds.
- **Check the AI work:** the lobby ledger shows live verified and rejected counters. After any call, open **Pipeline Audit** on the reveal to see the case source, solver result and blind-verifier confidence.
- **Share it:** the shift report has **Copy shift receipt** (Wordle-style squares with pins) and **Download receipt PNG** (a 1080×1350 paper card drawn on canvas, no image library).

---

## The real problem

Pitches, READMEs, launch posts and demo days reward confidence. AI made it free to sound funded, shipped and loved. Every day we read claims like “50,000 weekly users” or “4.8k stars” — and checking them costs time nobody spends. So the loudest voice usually wins.

**LARP OR LEGIT** turns that daily trade-off into a playable game. You are on the desk with six pitches, a 2:30 shift clock and a stack of receipts. Every receipt you flip **costs 3 seconds**. Exactly one receipt is the smoking gun. Pin it, wager your conviction, and call **LEGIT** or **LARP** before the clock runs out.

## The twist

- **Checking costs time.** You cannot read everything. Every flip burns clock; right calls refund +5 seconds; the clock does not stop for doubt.
- **The panel is theatre.** An AI **Advocate** and an AI **Skeptic** argue over every pitch. They never see the receipts — they are pure rhetoric. One of them is always “right”, and that is exactly the trap.
- **One smoking gun per case.** Every case has exactly one decisive **independent record** (GitHub API stats, live HTTP fetch, registry filing, bank settlement export, public store listing, package registry). Everything else is **context** (independent but inconclusive) or **self-reported** (README, landing page, hard-coded badge, cropped screenshot, founder email). A claim is not a receipt.
- **Confidence is a wager, not proof.** 1× / 2× / 3× conviction multiplies both the reward and the penalty.

## How to play

1. Press **Start a shift**. The first case is instant; the AI pitch desk fills later slots while you play.
2. Read the pitch file: founder, venture, three claims.
3. Flip receipts (**EXHIBIT A–D/E**). Each flip costs 3 seconds from the 2:30 clock.
4. **Pin** the one receipt that settles it (+60 if it is the decisive exhibit and your call is right).
5. Pick **conviction** 1×–3× and press **LEGIT** (`L`) or **LARP** (`P`).
6. Read the reveal (true verdict, the tell, every exhibit graded, both panel lines) and press `Enter` for the next pitch.
7. After six pitches: shift report with score, rank, AI coach debrief, and every call reviewed.

`Esc` pauses the shift. The clock stops while paused and while a reveal is open.

## Scoring

| Event | Points |
| --- | --- |
| Correct call | +100 base, +25 for each wager step over 1× |
| Correct call **and** decisive exhibit pinned | +60 |
| Correct call on the clock | +5 seconds back (capped at 2:30) |
| Wrong call | −50 × wager |
| Uncalled pitch when the clock hits zero | 0 (counted as missed) |
| End of shift | +6 per second left |
| Decisive exhibit flipped | −3 seconds (every flip) |

**Ranks:** Vibes Intern (under 500) → Junior Fact-Checker (500+) → Hype Detective (1,000+) → Receipt Auditor (1,600+) → Chief Receipts Officer (2,200+).

A perfect shift (6/6, smoking gun pinned every time, 3× wagers) plus time bonus is worth over 2,600 points. Personal best is stored locally in your browser.

## AI mode: the AI pitch desk

Every AI case passes a five-step pipeline before it can reach a player's desk. **No AI-written case is trusted as-is.**

| Step | What happens | Who does it |
| --- | --- | --- |
| 1. Write skeleton | One of 8 blueprints picks the verdict and the tell (thin repo, bought stars, fake raise, real CI, real bank settlements, real store listing, …). The model writes founder, venture, 3 claims and 4 receipt skeletons with hidden weight/polarity labels. | `deepseek-v4.1-flash:free` |
| 2. Solver on skeleton | Deterministic TypeScript checks schema, lengths, IDs, and the evidence rules: exactly one decisive independent receipt with the right polarity; the rest only context or self-reported; the solver derives the verdict itself. | plain code, no AI |
| 3. Prop desk | A second prompt writes the receipt bodies (concrete numbers, files, quotes). Then the **full solver** runs again over all fields. | `deepseek-v4.1-flash:free` |
| 4. Blind verifier | A second, **blind** model sees only the pitch and receipts — never the hidden labels, golden verdict or decisive id — and must independently name the same verdict **and** the same decisive exhibit (≥ 60% confidence). If it disagrees, the case is rejected and never shown. (Default verifier: `deepseek-v4-flash:free`; the generator model is only used as a hedge if the verifier model stalls.) | `deepseek-v4-flash:free` |
| 5. Panel + coach | Advocate and Skeptic lines are written from the pitch alone (never the receipts). The end-of-shift debrief is written from the player's real stats. | `mimo-v2.5:free` (Advocate), `deepseek-v4-flash:free` (Skeptic), `deepseek-v4.1-flash:free` (coach) |

```mermaid
flowchart LR
  A[Generate skeleton] --> B{Deterministic solver}
  B -- fail --> R[Reject draft]
  B -- pass --> C[Prop desk: write receipt bodies]
  C --> D{Full solver}
  D -- fail --> R
  D -- pass --> E{Blind verifier on a different model}
  E -- disagree or under 60% --> R
  E -- same verdict + same decisive exhibit --> F[(Verified pool → player desk)]
```

Rejected drafts are counted on the daily ledger, not hidden.

**How the desk works at runtime**

- The client prefetches ahead of the player: first it asks the verified pool, otherwise it runs generate → fill → verify in the background, and swaps a fresh AI case into a future slot of the current shift. A rejected draft is retried or skipped; the bank case stays in place.
- Every rejection is counted on the lobby ledger (“Drafts sent back”). The counters are real numbers stored in Netlify Blobs for the day.
- Panel lines are cached per case. The coach is called once per finished shift.
- **Free models used:** `deepseek-v4.1-flash:free`, `deepseek-v4-flash:free`, `mimo-v2.5:free` (via an OpenAI-compatible endpoint configured by `PITCHDESK_BASE_URL` / `PITCHDESK_API_KEY`). No paid model is required. Model names are shown in the UI next to every AI line.
- **Transport:** hedged calls — if the primary model is slow (1.6–2.4s), a fallback model is raced in parallel, so a single sluggish provider cannot stall a shift.

**How puzzles are checked (summary)**

1. Deterministic solver on the skeleton (structure + hidden evidence logic + self-derived verdict).
2. Deterministic solver again on the filled receipt bodies (lengths, content, metadata, one smoking gun).
3. A blind verifier on a second model (hedged to the generator only if the verifier stalls) must agree on verdict **and** decisive exhibit.
4. Only then does the case enter the playable pool, labelled with the verifier model and confidence on the pitch card (“✓ Blind verifier · deepseek-v4.1-flash · 95% confident”).

## Deck: bank cases + AI cases

- **8 hand-authored training cases** (`shared/bank.ts`) start every shift instantly and act as the fallback if free models are slow or down. They pass the same deterministic solver in `tests/game.test.ts` and cover 4 LARP + 4 LEGIT tells: thin repo, forked template with fake stars, unfiled funding round, inflated OSS stats; real CI/tests, bank settlement export, live public API, public store listing.
- **AI cases** replace future slots in the deck as they pass the pipeline. A shift mixes both; the pitch card shows `AI PITCH · VERIFIED` or `DESK TRAINING CASE`.
- Duplicate venture names inside one shift are skipped.

## Product tour

- **Lobby** — typographic hero, 3-card “why”, AI-desk toggle, personal best, live desk ledger (verified / rejected / shifts / calls).
- **Shift** — pitch file, receipt grid with 3D flip and floating `−3s` / `+5s` time tickers, hot-streak tag, The Panel (with typing badge and line fade-in), sticky decision tray, 2:30 clock that warns at 0:30 and pulses hard at 0:10.
- **Reveal** — rubber-stamp verdict with desk thud (and a red flash plus shake on a wrong call), the tell, every receipt graded (SMOKING GUN / CONTEXT / SELF-REPORTED), AI panel reactions with who was right, score delta, and a collapsible **Pipeline Audit** (source, solver PASS, blind-verifier model and confidence).
- **Shift report** — counted-up final score, rank stamp, score chips, result squares, palette paper confetti at Receipt Auditor and above, AI coach debrief, today's top-ten leaderboard with your row highlighted, every call reviewed with the tell, copyable text receipt and downloadable PNG receipt.
- **How to play** — rules, scoring table, evidence key, the full AI pipeline, honest limits.

## Game feel and sound

- **Desk opening:** on the first visit of a session, two kraft-paper halves slide apart to reveal the desk with a `RECEIPTS DESK · OPEN` seal (skipped for reduced motion).
- **Paper texture:** a static inline SVG `feTurbulence` grain overlay (multiply, 5.5% opacity, no image file, never blocks clicks).
- **Motion:** 3D receipt flip, staggered dossier and receipt entrance on each new pitch, pin drop with a gold ring, rubber-stamp slam with a 2 px desk thud, wrong-call red flash and shake, floating `−3s` / `+5s` pills, key-press flash on the tray buttons, and a clock heartbeat at 0:30 and 0:10. All of it respects `prefers-reduced-motion`.
- **Sound (all procedural Web Audio, no files):** band-pass noise paper rustle on flip, heavier `90 → 40 Hz` thump plus noise transient on stamp, low-clock ticks, plus `navigator.vibrate` haptics on flip, pin, stamp and wrong call where supported.
- **No new runtime dependencies:** confetti, PNG export and grain are hand-written.

## Daily leaderboard

- Every finished shift posts its score to today's board (UTC day), shown on the shift report as the top ten with your row highlighted. A desk name is optional (default `Anonymous`) and can be changed later.
- Stored in Netlify Blobs under `leaderboard/YYYY-MM-DD` on a strongly consistent store. Each write is compare-and-swap: read the blob with its ETag, merge the score, write with `onlyIfMatch` (or `onlyIfNew` on the first write). If another finish lands first, Blobs rejects the write and the merge retries against the fresh record, so two shifts that finish together both stay on the board.
- The board keeps the best 100 scores per day; ties go to the earlier finisher. Scores are bounds-checked server-side against the maximum a shift can earn, and entries carry a private token so only the browser that posted a score can rename it.

## Tech stack

- **Frontend:** React 19 + TypeScript + Vite, hand-written CSS (paper/ink/stamp design system, self-hosted Instrument Serif + Instrument Sans + JetBrains Mono via Fontsource). Procedural WebAudio sounds, zero image/audio assets.
- **Backend:** Netlify Functions v2 (TypeScript, `/api/*`), Netlify Blobs for the draft store, verified pool, panel cache, daily stats and the daily leaderboard.
- **Shared logic:** `shared/` (types, scoring, solver/validator, bank cases, blueprints) imported by both client and functions and covered by Vitest.
- **Tests:** `npm test` — 26 tests covering bank cases, deterministic solver, metadata rules, sanitizers, scoring and the daily leaderboard (merge rules, score bounds, concurrent ETag compare-and-swap).

### API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/stats` | Today's desk ledger (`generated`, `verified`, `rejected`, `shifts`, `calls`) |
| `POST /api/stats` | `{event: "shift" \| "call"}` bumps the ledger |
| `GET /api/leaderboard` | Today's top ten scores (`{day, entries, total}`) |
| `POST /api/leaderboard` | `{score, called, correct, pins, name?, id?, token?}` posts a shift (or renames with `id` + `token`) → top ten + `{entry, placement, token}` |
| `GET /api/case-pool?exclude=ids` | Random verified AI case not yet seen, or `null` |
| `POST /api/case-generate` | `{want?: "LEGIT" \| "LARP"}` → draft filled by generator, solver-checked → `{draftId, case}` |
| `POST /api/case-fill` | `{draftId}` → receipt bodies written, full solver re-run → `{case}` |
| `POST /api/case-verify` | `{draftId}` → blind verifier; on agreement adds case to pool → `{verified, case?, reason}` |
| `POST /api/panel` | `{caseId}` → `{advocate, skeptic}` lines from two models (cached) |
| `POST /api/coach` | shift stats → `{title, verdict, tip, model}` |

## Run locally

```bash
npm install
# .env (see .env.example)
# PITCHDESK_BASE_URL=https://tokenharbor.ai/v1
# PITCHDESK_API_KEY=your_free_tier_key
npm run dev          # netlify dev: Vite on :5173 proxied at http://localhost:8888, functions on /api/*
npm test             # vitest (solver, bank, scoring)
npm run build        # tsc --noEmit && vite build
```

Deploy: `npm run deploy` (Netlify CLI, after `netlify link`; set `PITCHDESK_BASE_URL` and `PITCHDESK_API_KEY` in the site environment).

The game is fully playable with **no key configured** — it runs on the bank deck, house panel lines and a local fallback debrief; the AI pitch desk simply stays idle.

## Known limits (honest)

- Founders, ventures, domains, repos and receipts are **fictional game artifacts**. There are no live lookups against real people, repos or companies. The game teaches evidence hygiene using fictional cases.
- Free-tier models can be slow or rate-limited. Steps have hard timeouts and hedged fallbacks; when the desk fails, the shift continues on bank cases. The AI coach may be offline — a local debrief replaces it.
- AI cases are stochastic: wording, categories and tells vary between runs. The solver + blind verifier gate keeps only unambiguous, rule-consistent cases; rejected drafts are counted, not hidden.
- Scores are client-side single-player state (personal best in `localStorage`); there is no anti-cheat. The daily ledger counters are server-side. The daily leaderboard is also client-reported: scores are checked against the maximum a shift can earn, but they are not verified replays. The board clears each UTC day and keeps the best 100 scores.
- The shared AI pool is bounded (last 36 verified cases). Panel lines are cached by case id; new model prompts use a versioned cache key.
- Pixel-perfect visual QA was done on desktop Chromium; mobile layouts are responsive but not tested on real devices.

## Repo layout

```
src/                 React app (lobby, shift, reveal, results, how-to) + API client + game state hook + sound
shared/              types, scoring, solver/validator, bank cases, blueprints (client + server)
netlify/functions/   case-generate, case-fill, case-verify, case-pool, panel, coach, stats, leaderboard
netlify/lib/         model client (hedged), prompts, blob store (ETag compare-and-swap), pool/stats/leaderboard helpers
tests/               vitest suite for solver, bank, scoring and the leaderboard
docs/                short gameplay GIF used in this README
```

---

Built from a blank repo during the LARPATHON 6-hour sprint. Every receipt is earned, not rendered.
