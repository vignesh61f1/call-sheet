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

## The scene importer ("AI helper")

Open the **⚡ Quick import** card and paste scenes, one per line. It reads the
scene number, description and time from each line and shows a live preview
before you add them.

To be clear about what it is: this is a **deterministic, rules-based parser**
(regex in `src/parser.ts` + time normalisation in `src/time.ts`). There is **no
LLM, no API key and no network call** — it runs entirely in the browser, which
is why it works offline and is fully unit-tested. The brief called this feature
an "AI helper", so the name is kept, but the implementation is plain parsing.

It understands loose, real-world formats, e.g.:

```
1 - INT. KITCHEN - DAY - 8:00am
Scene 2: Car chase on the bridge, 14:30
3. Rooftop confrontation @ 6pm
Breakfast scene 0730
```

Times are normalised from many spellings (`7pm`, `7:30 PM`, `0730`, `14:30`) to
a canonical 24h value, then displayed in a friendly 12h label.

---

## How AI coding tools were used

This project was built with an AI coding agent (**Hermes Agent**). AI was used to:

- Scaffold the Vite + React + TypeScript project and the component structure.
- Write the time-normalisation and plain-text scene-parsing logic, plus their
  Vitest unit tests.
- Design the cinematic dark UI and the print/share behaviour.

Every file was reviewed, the type-check (`tsc`) and the full test suite were run,
and the UI was verified in a real browser (screenshots, time-order checks)
before completion.

---

## Project layout

```
src/
  types.ts        data model + empty sheet
  time.ts         time parse / format / sort helpers
  parser.ts       AI helper — plain text -> scenes
  storage.ts      localStorage load / save
  App.tsx         UI: editor + clean call-sheet view
  styles.css      cinematic theme + responsive + print rules
  *.test.ts       Vitest unit tests (12 tests)
```
