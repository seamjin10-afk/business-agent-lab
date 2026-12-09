import { defineConfig } from "vite";
import { resolve } from "path";

// Single-file build of the campaign (npm run build:single): every picture becomes a data URL and the
// code is one bundle, so scripts/inline-single.mjs can pack it all into dist-single/old-world-company.html
// (opens from a double-click, no server).
export default defineConfig({
  base: "./",
  server: { fs: { allow: [".."] } },
  build: {
    outDir: "dist-single",
    emptyOutDir: true,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { input: { index: resolve(__dirname, "index.html") }, output: { inlineDynamicImports: true } },
  },
});
