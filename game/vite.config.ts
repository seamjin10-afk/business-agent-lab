import { defineConfig } from "vite";
import { resolve } from "path";

// The rig sources live in ../rigging (kept as delivered); let the dev server read them.
// index.html = campaign, battle.html = stand-alone battle test page.
export default defineConfig({
  base: "./",   // relative asset paths: the build also runs from a file or a sub-path
  server: { fs: { allow: [".."] } },
  build: { rollupOptions: { input: { index: resolve(__dirname, "index.html"), battle: resolve(__dirname, "battle.html") } } },
});
