import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  // src/ai.ts reads these un-prefixed env names; Vite only exposes vars to the
  // browser bundle whose name starts with one of these prefixes.
  envPrefix: ["VITE_", "OPENAI_", "ANTHROPIC_", "GEMINI_", "AI_"],
});
