import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Match Express `PORT` (default 3000). Override with API_URL / VITE_API_PROXY_TARGET when needed. */
function apiProxyTarget(): string {
  const explicit =
    process.env.VITE_API_PROXY_TARGET ||
    process.env.API_URL ||
    process.env.API_PORT;
  if (explicit) {
    if (/^https?:\/\//i.test(explicit)) return explicit;
    return `http://localhost:${explicit}`;
  }
  const port = process.env.PORT || "3000";
  return `http://localhost:${port}`;
}

export default defineConfig({
  root: __dirname,
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: apiProxyTarget(),
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      "@shared": resolve(__dirname, "../src"),
    },
  },
});
