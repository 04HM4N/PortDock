import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 3001,
    strictPort: true,
    // Cloud preview: allow exactly the hostname this VM was given.
    allowedHosts: process.env.PREVIEW_HOST ? [process.env.PREVIEW_HOST] : [],
  },
  // Set BASE_PATH when the app is not served from a domain root,
  // e.g. GitHub Pages: BASE_PATH=/portdeck/ npm run build
  base: process.env.BASE_PATH ?? "/",
  build: {
    target: "es2020",
    assetsInlineLimit: 2048,
  },
});
