import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig({
  root: "client",
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "client/src"),
    },
  },
  build: {
    outDir: path.resolve(__dirname, "dist/client"),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("framer-motion")) return "vendor-motion";
          if (id.includes("lucide-react") || id.includes("react-icons")) return "vendor-icons";
          if (id.includes("@radix-ui")) return "vendor-radix";
          if (
            id.includes("/react/") || id.includes("\\react\\") ||
            id.includes("/react-dom/") || id.includes("\\react-dom\\") ||
            id.includes("/scheduler/") || id.includes("\\scheduler\\") ||
            id.includes("wouter") || id.includes("react-helmet-async")
          ) {
            return "vendor-react";
          }
        },
      },
    },
  },
});
