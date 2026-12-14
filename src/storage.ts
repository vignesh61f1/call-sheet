import type { CallSheet } from "./types";
import { emptySheet } from "./types";

const KEY = "callsheet:v1";

export function loadSheet(): CallSheet {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySheet();
    const parsed = JSON.parse(raw) as Partial<CallSheet>;
    return { ...emptySheet(), ...parsed };
  } catch {
    return emptySheet();
  }
}

export function saveSheet(sheet: CallSheet): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(sheet));
  } catch {
    // Storage full or unavailable — fail quietly; the UI still works in-memory.
  }
}
