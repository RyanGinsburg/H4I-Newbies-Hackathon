import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Send /api/... requests to the Flask backend (backend/src/app.py)
    proxy: {
      "/api": "http://127.0.0.1:8000",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Bump the "r3" tag to force fresh asset URLs if a CDN ever caches a bad copy.
        entryFileNames: "assets/[name]-[hash]-r3.js",
        chunkFileNames: "assets/[name]-[hash]-r3.js",
        assetFileNames: "assets/[name]-[hash]-r3[extname]",
      },
    },
  },
})
