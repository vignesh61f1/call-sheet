// Vercel serverless function — served at /api/ai. Reads provider keys from the
// project's Environment Variables (Vercel dashboard); they never reach the client.
import { handleAi } from "./_core";

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body ?? {});
    const out = await handleAi((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}, body);
    return res.status(200).json(out);
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : "AI error" });
  }
}
