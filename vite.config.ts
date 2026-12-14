import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleAi } from "./api/_core";

// Dev-only endpoint so `npm run dev` can use AI with keys from a local .env.
// The keys stay in the Node dev server and are NEVER sent to the browser —
// in production the same /api/ai path is served by a Netlify or Vercel function.
function aiDevEndpoint(env: Record<string, string>): Plugin {
  return {
    name: "ai-dev-endpoint",
    configureServer(server) {
      server.middlewares.use("/api/ai", (req, res) => {
        if (req.method !== "POST") { res.statusCode = 405; res.end(); return; }
        let body = "";
        req.on("data", (c) => (body += c));
        req.on("end", async () => {
          res.setHeader("Content-Type", "application/json");
          try {
            res.end(JSON.stringify(await handleAi(env, JSON.parse(body || "{}"))));
          } catch (e) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: e instanceof Error ? e.message : "AI error" }));
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Empty prefix loads ALL vars (incl. OPENAI_API_KEY) for server-side use only.
  // Nothing here is placed on import.meta.env, so no key reaches the client.
  const env = loadEnv(mode, process.cwd(), "");
  return {
    base: "./",
    plugins: [react(), aiDevEndpoint(env)],
  };
});
