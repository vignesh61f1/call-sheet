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
- **Scene importer** — paste a scene list as plain text and it fills the sheet
  for you (optional AI actions on top — see below).
- **Copy link** — copies a shareable URL with the whole sheet encoded in it;
  opening that link on another device rebuilds the sheet (no server needed).
- **Print** — a dedicated print stylesheet renders the sheet as clean A4 paper
  (print or "Save as PDF").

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

**Stack:** React 18 + TypeScript + Vite. No backend, no accounts — data lives in
`localStorage` only.

---

## The scene importer + optional AI

Open the **Scene importer** card. The status chip shows whether AI is on.

1. **Import list** (always on, offline). Paste scenes as plain text, one per
   line. A deterministic, rules-based parser (regex in `src/parser.ts` + time
   normalisation in `src/time.ts`) reads the number, description and time and
   shows a live preview — no LLM, no key, no network.

   ```
   1 - INT. KITCHEN - DAY - 8:00am
   Scene 2: Car chase on the bridge, 14:30
   3. Rooftop confrontation @ 6pm
   ```

2. **Smart import (AI)** — reads messy pasted text (emails, prose, rough notes)
   and extracts clean scenes beyond what regex can do.

3. **Generate day (AI)** — describe the shoot in a sentence and it drafts a
   title, location, scenes and cast to edit.

The two AI buttons are greyed until a key is set; hover them to see what each
does. Times are normalised from many spellings (`7pm`, `7:30 PM`, `0730`,
`14:30`) to a 24h value, then shown as a friendly 12h label. The call sheet also
auto-derives the standard **I/E** (INT/EXT) and **D/N** (DAY/NIGHT) schedule
columns from each scene heading — no extra typing.

### Turning AI on (optional)

AI is **off by default and the app is fully usable without it.** The provider
call runs **server-side**, so no API key ever reaches the browser. Set **one**
key and the two AI buttons light up (the status chip reads e.g. `AI on · GPT`).

**Local:**

```bash
cp .env.example .env
# set exactly ONE of:
#   OPENAI_API_KEY=sk-...         -> GPT     (default gpt-4o-mini)
#   ANTHROPIC_API_KEY=sk-ant-...  -> Claude  (default claude-3-5-sonnet-latest)
#   GEMINI_API_KEY=...            -> Gemini  (default gemini-1.5-flash)
npm run dev
```

`npm run dev` serves `/api/ai` from a small Vite dev endpoint that reads `.env`
**in the Node server** — the key stays server-side.

**Hosted (Netlify or Vercel):** deploy the repo and set the same variable in the
host's **Environment Variables**. No code change needed:

- **Netlify** — `netlify.toml` points at `netlify/functions/ai.ts` and rewrites
  `/api/*` to it.
- **Vercel** — `api/ai.ts` is auto-served at `/api/ai`.

Both read the key from `process.env` at request time, so it is never bundled
into the public client. (A plain static host with no functions — e.g. GitHub
Pages — simply shows AI as off.) Optional `AI_MODEL` picks a model; `AI_BASE_URL`
points the OpenAI slot at an OpenAI-compatible gateway (OpenRouter, Azure, local).

> Security: never commit a real key. `.env` is gitignored; only `.env.example`
> is tracked. Keys live in your local `.env` or the host's env vars — never in
> the browser bundle.

---

## How AI coding tools were used

This project was built with an AI coding agent (**Hermes Agent**). AI was used to:

- Scaffold the Vite + React + TypeScript project and the component structure.
- Write the time-normalisation, scene-parsing and AI-integration logic.
- Design the real-world call-sheet UI and the print / copy-link behaviour.

Every file was reviewed, the type-check (`tsc`) was run, and the UI was verified
in a real browser (desktop + mobile screenshots, time-order and responsiveness
checks) before completion.

---

## Project layout

```
src/
  main.tsx     app entry (mounts React)
  App.tsx      UI: editor + clean call-sheet view
  types.ts     data model + empty sheet
  time.ts      time parse / format / sort helpers
  parser.ts    plain text -> scenes; I/E + D/N derivation
  ai.ts        thin AI client — talks to /api/ai, no key in the browser
  storage.ts   localStorage load / save
  styles.css   theme + responsive + print rules
api/
  _core.ts     server-side AI logic (provider calls; reads key from env)
  ai.ts        Vercel function  -> /api/ai
netlify/
  functions/
    ai.ts      Netlify function -> /api/ai (via netlify.toml)
vite.config.ts dev-only /api/ai endpoint so `npm run dev` has AI too
```
