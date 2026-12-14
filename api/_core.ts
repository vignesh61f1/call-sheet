// Server-side AI core. Runs ONLY in a Node server — the Vite dev endpoint
// locally, or a Netlify / Vercel function in production. It reads the provider
// key from the SERVER environment and calls the provider directly, so no API
// key is ever sent to the browser. Standalone (no imports) so each host can
// bundle it on its own.

type Provider = "openai" | "anthropic" | "gemini";
interface Resolved { provider: Provider; vendor: string; key: string; model: string; baseUrl: string; }

type Env = Record<string, string | undefined>;

function resolve(env: Env): Resolved | null {
  const model = env.AI_MODEL?.trim();
  const base = env.AI_BASE_URL?.trim();
  const openai = env.OPENAI_API_KEY?.trim();
  const anthropic = env.ANTHROPIC_API_KEY?.trim();
  const gemini = env.GEMINI_API_KEY?.trim();
  if (openai) return { provider: "openai", vendor: "GPT", key: openai, model: model || "gpt-4o-mini", baseUrl: (base || "https://api.openai.com/v1").replace(/\/$/, "") };
  if (anthropic) return { provider: "anthropic", vendor: "Claude", key: anthropic, model: model || "claude-3-5-sonnet-latest", baseUrl: "https://api.anthropic.com/v1" };
  if (gemini) return { provider: "gemini", vendor: "Gemini", key: gemini, model: model || "gemini-1.5-flash", baseUrl: "https://generativelanguage.googleapis.com/v1beta" };
  return null;
}

function extractJson(text: string): Record<string, unknown> {
  const t = (text || "").trim();
  try { return JSON.parse(t) as Record<string, unknown>; }
  catch {
    const s = t.indexOf("{"), e = t.lastIndexOf("}");
    if (s !== -1 && e > s) { try { return JSON.parse(t.slice(s, e + 1)) as Record<string, unknown>; } catch { /* fall */ } }
    throw new Error("AI returned malformed JSON.");
  }
}

async function post(url: string, headers: Record<string, string>, body: unknown): Promise<Record<string, unknown>> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!res.ok) { const d = await res.text().catch(() => ""); throw new Error(`Provider error (${res.status}). ${d.slice(0, 180)}`); }
  return (await res.json()) as Record<string, unknown>;
}

async function chat(r: Resolved, system: string, user: string): Promise<Record<string, unknown>> {
  if (r.provider === "openai") {
    const data = await post(`${r.baseUrl}/chat/completions`, { Authorization: `Bearer ${r.key}` }, {
      model: r.model, temperature: 0.3, response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
    });
    return extractJson(((data.choices as { message?: { content?: string } }[])?.[0]?.message?.content) ?? "{}");
  }
  if (r.provider === "anthropic") {
    const data = await post(`${r.baseUrl}/messages`, { "x-api-key": r.key, "anthropic-version": "2023-06-01" }, {
      model: r.model, max_tokens: 1500, temperature: 0.3,
      system: `${system} Respond with raw JSON only — no markdown fences.`,
      messages: [{ role: "user", content: user }],
    });
    return extractJson(((data.content as { text?: string }[])?.[0]?.text) ?? "{}");
  }
  const data = await post(`${r.baseUrl}/models/${r.model}:generateContent?key=${encodeURIComponent(r.key)}`, {}, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { temperature: 0.3, responseMimeType: "application/json" },
  });
  return extractJson(((data.candidates as { content?: { parts?: { text?: string }[] } }[])?.[0]?.content?.parts?.[0]?.text) ?? "{}");
}

const PARSE_SYSTEM =
  "You turn messy production notes into a film call-sheet scene list. " +
  'Reply ONLY as JSON: {"scenes":[{"number":"string","description":"a proper slugline like INT. KITCHEN - DAY","time":"24h HH:MM or empty"}]}. ' +
  "Infer INT/EXT and DAY/NIGHT when obvious. Keep scene order. Do not invent times that are not implied.";

const GENERATE_SYSTEM =
  "You are a 1st AD drafting a one-day shoot from a premise. " +
  'Reply ONLY as JSON: {"title":"string","location":"string",' +
  '"scenes":[{"number":"string","description":"slugline INT./EXT. ... - DAY/NIGHT","time":"24h HH:MM"}],' +
  '"cast":[{"name":"realistic actor name","character":"string","callTime":"24h HH:MM"}]}. ' +
  "Produce 3-6 scenes in shooting order and 2-4 cast. Call times should precede scene times sensibly.";

/** Dispatch one AI request. `op` is "status" | "parse" | "generate". */
export async function handleAi(env: Env, body: { op?: string; text?: string }): Promise<Record<string, unknown>> {
  const op = body?.op;
  const r = resolve(env);

  if (op === "status") {
    return r ? { enabled: true, label: `${r.vendor} · ${r.model}` } : { enabled: false, label: "" };
  }
  if (!r) throw new Error("AI is off. Set a provider key in the environment.");

  const text = String(body?.text ?? "");
  if (!text.trim()) throw new Error("No text provided.");

  if (op === "parse") {
    const json = await chat(r, PARSE_SYSTEM, text);
    return { scenes: json.scenes ?? [] };
  }
  if (op === "generate") {
    const json = await chat(r, GENERATE_SYSTEM, text);
    return { title: json.title ?? "", location: json.location ?? "", scenes: json.scenes ?? [], cast: json.cast ?? [] };
  }
  throw new Error(`Unknown op: ${String(op)}`);
}
