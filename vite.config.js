import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// /api diteruskan ke Express, jadi cookie login berlaku same-origin (aman, tanpa CORS).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": "http://localhost:4000" } }
});
