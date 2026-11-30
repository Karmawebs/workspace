import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
// Explicitly separate preview: replaces only the data client with an in-memory fixture.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^stream$/, replacement: "stream-browserify" },
      { find: /^buffer$/, replacement: "buffer/" },
      { find: /^events$/, replacement: "events/" },
      { find: /^util$/, replacement: "util/" },
      { find: /^process$/, replacement: "process/browser.js" },
      {
        find: "@supabase/supabase-js",
        replacement: fileURLToPath(new URL("./uiBackend.ts", import.meta.url)),
      },
      {
        find: /.*\/lib\/supabase$/,
        replacement: fileURLToPath(new URL("./uiBackend.ts", import.meta.url)),
      },
    ],
  },
  worker: { format: "es" },
  server: { host: "127.0.0.1", port: 5178, strictPort: true },
});
