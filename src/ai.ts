import type { Scene, CastMember } from "./types";
import { normalizeTime } from "./time";

/**
 * Optional AI layer. It is OFF by default and the app works fully without it
 * (the local rules-based parser always runs). When an OpenAI-compatible API
 * key is present in the environment it unlocks the smarter capabilities below.
 *
 * Configure in a .env file at the project root (see .env.example):
 *   VITE_OPENAI_API_KEY=sk-...          (required to turn AI on)
 *   VITE_AI_BASE_URL=https://api.openai.com/v1   (optional, OpenAI-compatible)
 *   VITE_AI_MODEL=gpt-4o-mini           (optional)
 *
 * NOTE: a Vite client bundle exposes VITE_* values to the browser. That's fine
 * for a local/demo assignment, but do not ship a production build with a real
 * secret key — proxy through a tiny backend instead.
 */

const env = ((import.meta as unknown as { env?: Record<string, string> }).env) ?? {};
const KEY = env.VITE_OPENAI_API_KEY?.trim();
const BASE = (env.VITE_AI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/$/, "");
const MODEL = env.VITE_AI_MODEL?.trim() || "gpt-4o-mini";

export function aiEnabled(): boolean {
  return Boolean(KEY);
}

export function aiModelLabel(): string {
  return MODEL;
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

async function chatJSON(system: string, user: string): Promise<Record<string, unknown>> {
  if (!KEY) throw new Error("AI is off. Set VITE_OPENAI_API_KEY in .env to enable it.");
  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${KEY}` },
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`AI request failed (${res.status}). ${detail.slice(0, 160)}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content ?? "{}";
  try {
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    throw new Error("AI returned malformed JSON.");
  }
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
