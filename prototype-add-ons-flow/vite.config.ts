import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import { buildInfo } from "../scripts/build-info.mjs";

// Standalone dev server for this prototype, kept separate from the
// library's own vite.config.ts (which builds the publishable package).
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react(), tailwindcss()],
  // Build stamp + changelog for the launcher's version history (see
  // scripts/build-info.mjs). Read once per build / dev-server start.
  define: {
    __BUILD_INFO__: JSON.stringify(buildInfo()),
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../src", import.meta.url)),
    },
  },
  server: {
    port: 5678,
  },
});
