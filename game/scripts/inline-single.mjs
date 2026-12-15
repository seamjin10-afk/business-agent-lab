// Packs dist-single/index.html with its script and stylesheet inlined into one HTML file.
import { readFileSync, writeFileSync, statSync } from "fs";
import { join } from "path";
const dir = new URL("../dist-single/", import.meta.url).pathname;
let html = readFileSync(join(dir, "index.html"), "utf8");
html = html.replace(/<link rel="modulepreload"[^>]*>\s*/g, "");
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_, f) => `<style>${readFileSync(join(dir, f), "utf8")}</style>`);
html = html.replace(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>/g, (_, f) =>
  `<script type="module">${readFileSync(join(dir, f), "utf8").replace(/<\/script/gi, "<\\/script")}</script>`);
const out = join(dir, "old-world-company.html");
writeFileSync(out, html);
console.log(out, (statSync(out).size / 1048576).toFixed(1) + " MB");
