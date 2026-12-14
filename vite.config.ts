import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  // Only VITE_* vars are exposed to the browser (Vite default). Provider keys
  // (OPENAI_API_KEY, etc.) are intentionally NOT exposed, so a key set in the
  // build/deploy environment can never be baked into the public client bundle.
});
