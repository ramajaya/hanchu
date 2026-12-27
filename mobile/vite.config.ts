import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Builds the website's own screens into files that ship inside the apps. Next.js is only
// used for links and navigation there, so src/ has small stand-ins for those two modules.
export default defineConfig({
  css: { postcss: here("..") },
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "next/link": here("src/link.tsx"),
      "next/navigation": here("src/navigation.ts"),
      "@": here(".."),
    },
  },
  oxc: { jsx: { runtime: "automatic" } },
});
