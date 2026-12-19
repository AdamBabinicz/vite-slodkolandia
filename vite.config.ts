import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const preloadConfiguratorChunk = (): Plugin => ({
  name: "preload-configurator-chunk",
  transformIndexHtml: {
    order: "post",
    handler(html, ctx) {
      if (!ctx.bundle) return html;
      const chunk = Object.values(ctx.bundle).find(
        (item) => item.type === "chunk" && item.name === "Konfigurator"
      );
      if (!chunk || chunk.type !== "chunk") return html;
      const targets = [
        chunk.fileName,
        ...chunk.imports.filter(
          (f) => !f.includes("vendor-motion") && !html.includes(f)
        ),
      ].map((f) => `/${f}`);
      const snippet = `<script>(function(){var p=location.pathname;if(p==="/konfigurator"||p==="/konfigurator/"||p==="/en/configurator"||p==="/en/configurator/"){${JSON.stringify(targets)}.forEach(function(h){var l=document.createElement("link");l.rel="modulepreload";l.href=h;document.head.appendChild(l);});}})();</script>`;
      return html.replace("</head>", `    ${snippet}\n  </head>`);
    },
  },
});
const stripUnusedOrtWasm = (): Plugin => ({
  name: "strip-unused-ort-wasm",
  generateBundle(_options, bundle) {
    for (const fileName of Object.keys(bundle)) {
      if (fileName.includes("ort-wasm") && fileName.endsWith(".wasm")) {
        delete bundle[fileName];
      }
    }
  },
});
export default defineConfig({
  root: "client",
  plugins: [react(), preloadConfiguratorChunk(), stripUnusedOrtWasm()],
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
