import path from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(() => {
  // Per Vite's config docs, only env vars already present in the current
  // process are available while vite.config.ts is being evaluated.
  const tauriPlatform = process.env.TAURI_ENV_PLATFORM;
  const tauriDebug = process.env.TAURI_ENV_DEBUG;
  const minify: false | "esbuild" = tauriDebug ? false : "esbuild";

  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
    clearScreen: false,
    // Tauri expects the frontend dev server on a fixed port.
    // Force IPv4 here because this Windows environment rejects binding to ::1.
    server: { host: "127.0.0.1", port: 1420, strictPort: true },
    // This prefix controls which env vars are exposed to browser code through import.meta.env.
    envPrefix: ["VITE_", "TAURI_ENV_*"],
    build: {
      target: tauriPlatform === "windows" ? "chrome105" : "safari13",
      minify,
      sourcemap: !!tauriDebug,
      // KaTeX (262 kB), mermaid.core (670 kB), cynefin (659 kB) and the elk
      // layout engine (1.5 MB) are loaded dynamically only when math or
      // diagrams are present. They exceed the default 500 kB warning limit but
      // are necessary third-party libraries, so raise the threshold.
      chunkSizeWarningLimit: 2048,
    },
    test: {
      globals: true,
      environment: "jsdom",
      // Run this once before tests so DOM matchers like toBeInTheDocument are available.
      setupFiles: ["./src/test/setup.ts"],
      // Role queries over full pages (settings, menus) take several seconds in jsdom;
      // the 5s default made them time out intermittently.
      testTimeout: 15000,
    },
  };
});
