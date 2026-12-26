import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          supabase: ["@supabase/supabase-js"],
          "framer-motion": ["framer-motion"],
          "lucide-react": ["lucide-react"],
          "react-router": ["react-router", "react-router-dom"],
          qrcode: ["qrcode"],
        },
      },
    },
  },
});
