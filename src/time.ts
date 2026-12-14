/** Time helpers. All internal times are 24h "HH:MM" strings. */

/** Parse many written time formats into canonical "HH:MM" (24h). Returns "" if unparseable. */
export function normalizeTime(raw: string): string {
  if (!raw) return "";
  const s = raw.trim().toLowerCase().replace(/\./g, ":");

  // 12h with am/pm, e.g. "7am", "7:30 pm", "7.30pm"
  const ampm = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = ampm[2] ? parseInt(ampm[2], 10) : 0;
    const mer = ampm[3];
    if (h < 1 || h > 12 || m > 59) return "";
    if (mer === "pm" && h !== 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    return pad(h) + ":" + pad(m);
  }

  // 24h, e.g. "07:30", "7:30", "0730", "7"
  const colon = s.match(/^(\d{1,2}):(\d{2})$/);
  if (colon) {
    const h = parseInt(colon[1], 10);
    const m = parseInt(colon[2], 10);
    if (h > 23 || m > 59) return "";
    return pad(h) + ":" + pad(m);
  }

  const compact = s.match(/^(\d{3,4})$/);
  if (compact) {
    const digits = compact[1].padStart(4, "0");
    const h = parseInt(digits.slice(0, 2), 10);
    const m = parseInt(digits.slice(2), 10);
    if (h > 23 || m > 59) return "";
    return pad(h) + ":" + pad(m);
  }

  const hourOnly = s.match(/^(\d{1,2})$/);
  if (hourOnly) {
    const h = parseInt(hourOnly[1], 10);
    if (h > 23) return "";
    return pad(h) + ":00";
  }

  return "";
}

/** Convert "HH:MM" 24h to a friendly 12h label, e.g. "07:30" -> "7:30 AM". */
export function formatTime(hhmm: string): string {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return hhmm || "—";
  let h = parseInt(m[1], 10);
  const min = m[2];
  const mer = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${min} ${mer}`;
}

/** Sort key: minutes since midnight. Empty/invalid times sort last. */
export function timeKey(hhmm: string): number {
  const m = hhmm.match(/^(\d{2}):(\d{2})$/);
  if (!m) return Number.MAX_SAFE_INTEGER;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}
