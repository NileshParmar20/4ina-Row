import { defineConfig } from "vite";
import react    from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  plugins: [
    react(),
    tailwind(), // Tailwind v4 — no config file needed
  ],
  server: {
    port: 5173,
    proxy: {
      "/api":       { target: "http://localhost:3001", changeOrigin: true },
      "/socket.io": { target: "http://localhost:3001", ws: true, changeOrigin: true },
    },
  },
  build: {
    outDir:    "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react:  ["react", "react-dom", "react-router-dom"],
          motion: ["framer-motion"],
          socket: ["socket.io-client"],
        },
      },
    },
  },
});
