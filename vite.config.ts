import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    // Same-origin in development: the browser calls /api on the Vite host, so the session
    // cookie is first-party. The Origin header is forwarded unchanged (the API allows 5173).
    proxy: {
      "^/api/": { target: "http://localhost:3000" },
    },
  },
  test: {
    // Node's fetch cannot resolve a relative URL, so tests talk to an absolute base.
    env: { VITE_API_BASE_URL: "http://localhost:3000/api/v1" },
    environment: "jsdom",
    globals: false,
    css: true,
    testTimeout: 10000,
    setupFiles: ["./tests/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "tests/**/*.test.{ts,tsx}"],
  },
});
