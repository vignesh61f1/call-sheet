import { normalizeTime } from "./time";
import type { Scene } from "./types";

let seq = 0;
function makeId(): string {
  // Stable-ish unique id without crypto dependency (keeps parser testable in node).
  seq += 1;
  return `s_${Date.now().toString(36)}_${seq.toString(36)}`;
}

/**
 * AI helper (rules-based): turn a pasted plain-text scene list into Scene rows.
 *
 * Handles lines such as:
 *   "1 - INT. KITCHEN - DAY - 8:00am"
 *   "Scene 2: Car chase on the bridge, 14:30"
 *   "3. Rooftop confrontation @ 6pm"
 *   "Breakfast scene 0730"
 */
export function parseScenes(text: string): Scene[] {
  const lines = text.split(/\r?\n/);
  const scenes: Scene[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    let work = line;

    // 1. Pull out a time token anywhere in the line.
    const time = extractTime(work);
    if (time.matched) work = time.rest;

    // 2. Pull out the leading scene number.
    const num = extractNumber(work);
    if (num.matched) work = num.rest;

    // 3. Whatever remains is the description; tidy separators.
    const description = cleanDescription(work);

    // Skip lines that carry no usable content at all.
    if (!num.value && !description && !time.value) continue;

    scenes.push({
      id: makeId(),
      number: num.value || String(scenes.length + 1),
      description: description || "(no description)",
      time: time.value,
    });
  }

  return scenes;
}

function extractTime(s: string): { matched: boolean; value: string; rest: string } {
  // Match 12h (7pm, 7:30 am) or 24h (14:30, 0730) tokens.
  const re = /\b(\d{1,2}:\d{2}\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm)|\d{3,4})\b/i;
  const m = s.match(re);
  if (!m) return { matched: false, value: "", rest: s };
  const value = normalizeTime(m[0].replace(/\s+/g, ""));
  if (!value) return { matched: false, value: "", rest: s };
  const rest = (s.slice(0, m.index) + s.slice((m.index ?? 0) + m[0].length)).trim();
  return { matched: true, value, rest };
}

function extractNumber(s: string): { matched: boolean; value: string; rest: string } {
  // "Scene 12", "#3", "4.", "5)", or a bare leading number.
  const re = /^\s*(?:scene\s*|#)?\s*(\d+[a-z]?)\s*[.):\-]?\s*/i;
  const m = s.match(re);
  if (!m) return { matched: false, value: "", rest: s };
  return { matched: true, value: m[1], rest: s.slice(m[0].length).trim() };
}

function cleanDescription(s: string): string {
  return s
    .replace(/^[\s,\-–—:@|]+/, "")
    .replace(/[\s,\-–—:@|]+$/, "")
    .trim();
}

/**
 * Derive the INT/EXT and DAY/NIGHT columns a real call sheet shows, straight
 * from the scene heading the user already typed (no extra input). Blank when
 * the heading doesn't say.
 */
export function sceneTags(description: string): { ie: string; dn: string } {
  const d = (description || "").toUpperCase();
  let ie = "";
  if (/\bINT\.?\s*\/\s*EXT\b|\bI\s*\/\s*E\b/.test(d)) ie = "I/E";
  else if (/\bINT\b/.test(d)) ie = "INT";
  else if (/\bEXT\b/.test(d)) ie = "EXT";

  let dn = "";
  if (/\bNIGHT\b|\bDUSK\b|\bEVENING\b/.test(d)) dn = "N";
  else if (/\bDAY\b|\bDAWN\b|\bMORNING\b|\bAFTERNOON\b/.test(d)) dn = "D";

  return { ie, dn };
}
