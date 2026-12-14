import type { Scene, CastMember } from "./types";
import { normalizeTime } from "./time";

/**
 * Thin client for the AI features. ALL provider calls happen server-side at
 * /api/ai — the Vite dev endpoint locally, or a Netlify / Vercel function in
 * production — so no API key is ever present in the browser. The app works
 * fully without AI; when no key is configured the status call reports "off".
 */

export interface AiStatus {
  enabled: boolean;
  label: string;
}

async function callApi(op: string, text?: string): Promise<Record<string, unknown>> {
  const res = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, text }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`AI request failed (${res.status}). ${detail.slice(0, 180)}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

/** Ask the server whether a key is configured. No secret ever leaves the server. */
export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const r = await callApi("status");
    return { enabled: Boolean(r.enabled), label: String(r.label ?? "") };
  } catch {
    return { enabled: false, label: "" };
  }
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Map loosely-typed AI output into clean Scene rows. */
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

/** Map loosely-typed AI output into clean Cast rows. */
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

/** Capability 1 — turn messy pasted text into clean scenes (server-side AI). */
export async function aiParseScenes(text: string): Promise<Scene[]> {
  const r = await callApi("parse", text);
  return coerceScenes(r.scenes);
}

/** Capability 2 — draft a whole day (title, location, scenes, cast) from a premise. */
export async function aiGenerateSheet(
  premise: string
): Promise<{ title: string; location: string; scenes: Scene[]; cast: CastMember[] }> {
  const r = await callApi("generate", premise);
  return {
    title: String(r.title ?? "").trim(),
    location: String(r.location ?? "").trim(),
    scenes: coerceScenes(r.scenes),
    cast: coerceCast(r.cast),
  };
}
