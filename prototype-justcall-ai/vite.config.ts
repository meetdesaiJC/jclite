import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
import { buildInfo } from "../scripts/build-info.mjs";

// Standalone dev server for the JustCall AI prototype. Mirrors
// prototype-add-ons-flow so the same design-system alias and Tailwind
// content scanning apply.
export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  // GitHub Pages serves the site from /<repo>/, so the Pages workflow sets
  // PAGES_BASE. Everywhere else (dev, Vercel, local builds) it stays "/".
  // Routing is hash-based, so no 404 fallback is needed on Pages.
  base: process.env.PAGES_BASE ?? "/",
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
    port: 5679,
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  preview: {
    port: 5679,
  },
});
