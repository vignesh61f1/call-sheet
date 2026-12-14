import type { Scene, CastMember } from "./types";
import { normalizeTime } from "./time";

/**
 * Optional AI layer. OFF by default — the app works fully without it (the local
 * rules-based parser always runs). It turns ON the moment ANY one of these keys
 * is present in a .env file at the project root (see .env.example):
 *
 *   VITE_OPENAI_API_KEY=sk-...        -> OpenAI (GPT)         [default gpt-4o-mini]
 *   VITE_ANTHROPIC_API_KEY=sk-ant-... -> Anthropic (Claude)   [default claude-3-5-sonnet-latest]
 *   VITE_GEMINI_API_KEY=...           -> Google (Gemini)      [default gemini-1.5-flash]
 *
 * Each key is routed to its own native API, so you can paste a raw GPT, Claude
 * OR Gemini key and it just works. Optional overrides:
 *   VITE_AI_MODEL=...      pick a specific model for whichever provider is active
 *   VITE_AI_BASE_URL=...   force an OpenAI-compatible endpoint (OpenRouter, Azure,
 *                          a local LLM, …) — used with VITE_OPENAI_API_KEY.
 *
 * NOTE: a Vite client bundle exposes VITE_* values to the browser. Fine for a
 * local/demo assignment; a production build should proxy calls through a small
 * backend instead of shipping a real secret.
 */

type Provider = "openai" | "anthropic" | "gemini";

interface Resolved {
  provider: Provider;
  key: string;
  model: string;
  baseUrl: string;
}

const env = ((import.meta as unknown as { env?: Record<string, string> }).env) ?? {};
const OPENAI_KEY = env.VITE_OPENAI_API_KEY?.trim();
const ANTHROPIC_KEY = env.VITE_ANTHROPIC_API_KEY?.trim();
const GEMINI_KEY = env.VITE_GEMINI_API_KEY?.trim();
const MODEL_OVERRIDE = env.VITE_AI_MODEL?.trim();
const BASE_OVERRIDE = env.VITE_AI_BASE_URL?.trim();

function resolve(): Resolved | null {
  if (OPENAI_KEY) {
    return {
      provider: "openai",
      key: OPENAI_KEY,
      model: MODEL_OVERRIDE || "gpt-4o-mini",
      baseUrl: (BASE_OVERRIDE || "https://api.openai.com/v1").replace(/\/$/, ""),
    };
  }
  if (ANTHROPIC_KEY) {
    return {
      provider: "anthropic",
      key: ANTHROPIC_KEY,
      model: MODEL_OVERRIDE || "claude-3-5-sonnet-latest",
      baseUrl: "https://api.anthropic.com/v1",
    };
  }
  if (GEMINI_KEY) {
    return {
      provider: "gemini",
      key: GEMINI_KEY,
      model: MODEL_OVERRIDE || "gemini-1.5-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    };
  }
  return null;
}

export function aiEnabled(): boolean {
  return resolve() !== null;
}

/** Short label for the status chip, e.g. "Claude · claude-3-5-sonnet-latest". */
export function aiModelLabel(): string {
  const r = resolve();
  if (!r) return "";
  const vendor = r.provider === "openai" ? "GPT" : r.provider === "anthropic" ? "Claude" : "Gemini";
  return `${vendor} · ${r.model}`;
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Map loosely-typed AI output into clean Scene rows (pure — unit tested). */
export function coerceScenes(raw: unknown): Scene[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: Scene[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const description = String(o.description ?? o.desc ?? o.set ?? "").trim();
    const number = String(o.number ?? o.scene ?? o.no ?? "").trim();
    const time = normalizeTime(String(o.time ?? o.start ?? ""));
    if (!description && !number && !time) continue;
    out.push({ id: uid("sc"), number: number || String(out.length + 1), description: description || "(no description)", time });
  }
  return out;
}

/** Map loosely-typed AI output into clean Cast rows (pure — unit tested). */
export function coerceCast(raw: unknown): CastMember[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: CastMember[] = [];
  for (const item of arr) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const name = String(o.name ?? o.actor ?? "").trim();
    const character = String(o.character ?? o.role ?? "").trim();
    const callTime = normalizeTime(String(o.callTime ?? o.call ?? o.time ?? ""));
    if (!name && !character && !callTime) continue;
    out.push({ id: uid("ca"), name, character, callTime });
  }
  return out;
}

/** Pull the first JSON object out of a model reply, tolerating stray prose/fences. */
export function extractJson(text: string): Record<string, unknown> {
  const trimmed = (text || "").trim();
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        /* fall through */
      }
    }
    throw new Error("AI returned malformed JSON.");
  }
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`AI request failed (${res.status}). ${detail.slice(0, 180)}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

/** Provider-agnostic: send a system + user prompt, get back parsed JSON. */
async function chatJSON(system: string, user: string): Promise<Record<string, unknown>> {
  const r = resolve();
  if (!r) throw new Error("AI is off. Add an API key to .env to enable it.");

  if (r.provider === "openai") {
    const data = await post(
      `${r.baseUrl}/chat/completions`,
      { Authorization: `Bearer ${r.key}` },
      {
        model: r.model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }
    );
    const content = ((data.choices as { message?: { content?: string } }[])?.[0]?.message?.content) ?? "{}";
    return extractJson(content);
  }

  if (r.provider === "anthropic") {
    const data = await post(
      `${r.baseUrl}/messages`,
      { "x-api-key": r.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" },
      {
        model: r.model,
        max_tokens: 1500,
        temperature: 0.3,
        system: `${system} Respond with raw JSON only — no markdown fences.`,
        messages: [{ role: "user", content: user }],
      }
    );
    const content = ((data.content as { text?: string }[])?.[0]?.text) ?? "{}";
    return extractJson(content);
  }

  // gemini
  const data = await post(
    `${r.baseUrl}/models/${r.model}:generateContent?key=${encodeURIComponent(r.key)}`,
    {},
    {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: { temperature: 0.3, responseMimeType: "application/json" },
    }
  );
  const content =
    ((data.candidates as { content?: { parts?: { text?: string }[] } }[])?.[0]?.content?.parts?.[0]?.text) ?? "{}";
  return extractJson(content);
}

/**
 * Capability 1 — Smart import. Turn messy, free-form text (emails, prose, a
 * rough schedule) into clean scenes with proper sluglines and 24h times.
 */
export async function aiParseScenes(text: string): Promise<Scene[]> {
  const system =
    "You turn messy production notes into a film call-sheet scene list. " +
    'Reply ONLY as JSON: {"scenes":[{"number":"string","description":"a proper slugline like INT. KITCHEN - DAY","time":"24h HH:MM or empty"}]}. ' +
    "Infer INT/EXT and DAY/NIGHT when obvious. Keep scene order. Do not invent times that are not implied.";
  const json = await chatJSON(system, text);
  return coerceScenes(json.scenes);
}

/**
 * Capability 2 — Generate a draft day from a logline / premise. Returns a
 * suggested title, location and a plausible set of scenes + cast to edit.
 */
export async function aiGenerateSheet(
  premise: string
): Promise<{ title: string; location: string; scenes: Scene[]; cast: CastMember[] }> {
  const system =
    "You are a 1st AD drafting a one-day shoot from a premise. " +
    'Reply ONLY as JSON: {"title":"string","location":"string",' +
    '"scenes":[{"number":"string","description":"slugline INT./EXT. ... - DAY/NIGHT","time":"24h HH:MM"}],' +
    '"cast":[{"name":"realistic actor name","character":"string","callTime":"24h HH:MM"}]}. ' +
    "Produce 3-6 scenes in shooting order and 2-4 cast. Call times should precede scene times sensibly.";
  const json = await chatJSON(system, premise);
  return {
    title: String(json.title ?? "").trim(),
    location: String(json.location ?? "").trim(),
    scenes: coerceScenes(json.scenes),
    cast: coerceCast(json.cast),
  };
}
