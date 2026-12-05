# CLAUDE.md

Low Bar: a static, offline-capable PWA for daily ~5 min core sessions with voice guidance and a streak.
Target device: Android Chrome. Hosted on GitHub Pages from the repo root.

## Hard constraints

- **No build step, no runtime dependencies, no backend.** Vanilla JS ES modules loaded directly by the browser.
- **Keep all paths relative** (`src/app.js`, not `/src/app.js`) — the site is served under a subpath.
- **Do not copy code from wger** (AGPL). Only its exercise schema is mirrored.
- User-facing text and speech announcements are **German**. Code, comments, docs are English.

## Commands

- `npm test` — runs `node --test "tests/**/*.test.js"`. Node built-in runner only.
- Local preview: `npx serve .` (or any static server). Needs `localhost`/HTTPS for wake lock; the SW only runs on the deployed site.

## Service worker

When publishing changed app files (push to `main` → GitHub Pages), **bump `CACHE` in `sw.js`** once
(`lowbar-v4` → `lowbar-v5`, …). Not needed per change: the SW is not registered on `localhost`. If one is still
installed there from earlier, unregister it once in DevTools (Application → Service workers).
When adding a new file the app loads, **add it to `FILES` in `sw.js`**, or it won't work offline.

## Architecture

Pure logic modules (tested, no DOM): `date`, `rotation`, `timeline`, `player`, `streak`, `storage`, `heatmap`.
Browser-only: `audio.js` (speech, Web Audio beeps, wake lock), `screens.js` (HTML string templates, escape with `esc`),
`app.js` (wiring, state, screen switching, SW registration). Keep new logic out of `app.js` and test it.

## Domain rules (source of truth for behaviour)

- Session: 3 exercises × 2 rounds (A B C A B C). Core categories: `anti-extension`, `anti-rotation`, `hip-back`, `control`.
  Pick the 3 categories least recently used, then LRU exercise per category (random tie-break). "Last used" is derived from `history`.
- 5 s lead-in, 10 s rest between blocks. `per_side` exercises run both sides per round with "Wechsel" + 5 s between; time applies per side.
- Modes: `duration` (hold `duration_s`), `reps` (fixed `time_budget_s`, always runs full; Skip allowed), `open` (until "Fertig").
- Bonus (after "Geschafft", optional, doesn't add to streak): one LRU each of `kihon`, `kata` (`open`), `mobility`.
- Streak: a day counts if a session reaches "Geschafft" (skips OK, abort doesn't). Local device date of completion.
  Today never breaks the streak until it's over.
- Freezes: start 1, max 5, never expire. Next freeze needs `7 × 2^held` completed days; progress resets on earning.
  On app open, each missed day up to yesterday consumes a freeze (stored as `kind: "freeze"`). Not enough → streak 0,
  remaining freezes kept, longest streak kept.
- State in `localStorage` key `lowbar.state`, with schema `version`. Current/longest streak are computed, never stored.
  Changing the schema needs a migration in `storage.js` and must keep JSON export/import working.

## Content

`data/exercises.json` is separately licensed (CC BY-SA 4.0, see `data/LICENSE.md`); code is MIT.
`tests/exercises.test.js` validates the pool — run tests after editing it.
