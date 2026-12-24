import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom", "zustand"],
          "flow-vendor": ["@xyflow/react", "@dagrejs/dagre"],
          "syntax-vendor": ["prism-react-renderer", "html-to-image"]
        }
      }
    }
  },
  test: {
    environment: "jsdom",
    globals: true
  }
});
