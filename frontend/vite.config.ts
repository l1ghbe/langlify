import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  // The security policy allows only files from our own server, so nothing is inlined.
  build: { assetsInlineLimit: 0 },
  // The server compares the address of the page with its own, so the host stays as it was.
  server: { proxy: { "/api": { target: "http://127.0.0.1:8000", changeOrigin: false } } },
  test: { environment: "jsdom" },
});
