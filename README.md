# 🎬 Call Sheet

A tiny, phone-friendly **call sheet** app for film shoots. A call sheet tells
everyone on a shoot *where to be and when* — this builds the smallest useful
version of one.

Live-feel single page. No sign-in. Everything saves in your browser
(`localStorage`), so you can close the tab and your sheet is still there.

---

## What it does

- **Shoot day** — set production title, date, location and the general call time.
- **Scenes** — scene number, short description, time.
- **Cast** — name, character, individual call time.
- **Clean call sheet** — a tabbed "Call Sheet" view, laid out like printed paper,
  with scenes and cast **sorted into time order** automatically. Opens fine on a phone.
- **AI helper** — paste a scene list as plain text and it fills the sheet for you.
- **Copy link** — copies a shareable URL with the whole sheet encoded in it;
  opening that link on another device rebuilds the sheet (no server needed).
- **Print** — a dedicated print stylesheet renders the sheet as clean A4 paper
  (print or "Save as PDF").

All four assignment "extras" are included: automated tests, the AI helper,
share, and print.

---

## Run it

```bash
npm install
npm run dev        # dev server (Vite) — open the printed localhost URL
```

Build / preview the production bundle:

```bash
npm run build      # type-checks (tsc) then builds to dist/
npm run preview
```

Run the tests:

```bash
npm test
```

**Stack:** React 18 + TypeScript + Vite. Tests with Vitest. No backend, no
accounts, no network calls — data lives in `localStorage` only.

---

## The scene importer + optional AI

Open the **Scene importer** card. It has three capabilities; the status chip on
the card shows whether AI is on.

1. **Import list** (always on, offline). Paste scenes as plain text, one per
   line. A deterministic, rules-based parser (regex in `src/parser.ts` + time
   normalisation in `src/time.ts`) reads the number, description and time and
   shows a live preview — no LLM, no key, no network, fully unit-tested.

   ```
   1 - INT. KITCHEN - DAY - 8:00am
   Scene 2: Car chase on the bridge, 14:30
   3. Rooftop confrontation @ 6pm
   ```

2. **Smart import (AI)** — pull scenes out of messy notes or an email into clean
   sluglines and 24h times, beyond what regex can do.

3. **Generate day (AI)** — describe a premise / logline and get a drafted title,
   location, scenes and cast to edit.

Times are normalised from many spellings (`7pm`, `7:30 PM`, `0730`, `14:30`) to a
canonical 24h value, then shown in a friendly 12h label. The call sheet also
auto-derives the standard **I/E** (INT/EXT) and **D/N** (DAY/NIGHT) schedule
columns from each scene heading — no extra typing.

### Turning AI on

The AI actions light up the moment an API key is present. You can paste a raw
key from **any** of the three major providers — each is routed to its own native
API:

```bash
cp .env.example .env
# set exactly ONE of:
#   VITE_OPENAI_API_KEY=sk-...        -> GPT     (default gpt-4o-mini)
#   VITE_ANTHROPIC_API_KEY=sk-ant-... -> Claude  (default claude-3-5-sonnet-latest)
#   VITE_GEMINI_API_KEY=...           -> Gemini  (default gemini-1.5-flash)
# optional: VITE_AI_MODEL=... to pick a specific model
npm run dev
```

Prefer one key for everything? Point the OpenAI slot at an OpenAI-compatible
gateway like OpenRouter (`VITE_AI_BASE_URL=https://openrouter.ai/api/v1`,
`VITE_AI_MODEL=anthropic/claude-3.5-sonnet`) — local LLMs (Ollama/LM Studio) and
Azure work the same way. The app is **fully usable without a key** — the local
parser covers the core requirement.

> Security note: a Vite client bundle exposes `VITE_*` values to the browser.
> That's fine for this local/demo assignment, but a production build should
> proxy AI calls through a small backend instead of shipping a real key.

---

## How AI coding tools were used

This project was built with an AI coding agent (**Hermes Agent**). AI was used to:

- Scaffold the Vite + React + TypeScript project and the component structure.
- Write the time-normalisation, scene-parsing and AI-coercion logic, plus their
  Vitest unit tests.
- Design the real-world call-sheet UI and the print / copy-link behaviour.

Every file was reviewed, the type-check (`tsc`) and the full test suite were run,
and the UI was verified in a real browser (desktop + mobile screenshots,
time-order and responsiveness checks) before completion.

---

## Project layout

```
src/
  types.ts        data model + empty sheet
  time.ts         time parse / format / sort helpers
  parser.ts       plain text -> scenes; I/E + D/N derivation
  ai.ts           optional AI layer — GPT / Claude / Gemini, off unless a key is set
  storage.ts      localStorage load / save
  App.tsx         UI: editor + clean call-sheet view
  styles.css      theme + responsive + print rules
  *.test.ts       Vitest unit tests (20 tests)
```
