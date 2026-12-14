// Netlify function — reached at /api/ai via the redirect in netlify.toml. Reads
// provider keys from the site's Environment Variables; they never reach the client.
import { handleAi } from "../../api/_core";

export const handler = async (event: { httpMethod?: string; body?: string | null }) => {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: JSON.stringify({ error: "POST only" }) };
  try {
    const out = await handleAi((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}, JSON.parse(event.body || "{}"));
    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify(out) };
  } catch (e) {
    return { statusCode: 500, body: JSON.stringify({ error: e instanceof Error ? e.message : "AI error" }) };
  }
};
