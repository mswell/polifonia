import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  root: "src/web",
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src/web", import.meta.url)) } },
  build: {
    outDir: mode === "site" ? "../../dist/site" : "../../dist/web",
    emptyOutDir: true,
    rolldownOptions: {
      input: mode === "site" ? undefined : {
        site: fileURLToPath(new URL("./src/web/index.html", import.meta.url)),
        app: fileURLToPath(new URL("./src/web/app/index.html", import.meta.url)),
        about: fileURLToPath(new URL("./src/web/sobre/index.html", import.meta.url)),
      },
    },
  },
  server: { proxy: { "/auth/callback": "http://localhost:3000", "^/api/": "http://localhost:3000", "/health": "http://localhost:3000" } },
  test: { root: ".", include: ["test/**/*.test.ts"] },
}));
