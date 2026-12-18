#!/usr/bin/env node
/* Builds game.js (single classic script) from js/core.js + js/main.js so the game
   also runs when index.html is opened directly from disk (file://).
   Source modules stay ES modules and are what tests import. */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const coreSrc = readFileSync(join(root, "js", "core.js"), "utf8");
const mainSrc = readFileSync(join(root, "js", "main.js"), "utf8");

const exported = [...coreSrc.matchAll(/^export\s+(?:const|function)\s+([A-Za-z_$][\w$]*)/gm)].map(m => m[1]);
if (!exported.length) throw new Error("no exports found in core.js");

const coreBody = coreSrc.replace(/^export\s+/gm, "");
const mainBody = mainSrc.replace(/^import\s+\*\s+as\s+C\s+from\s+["']\.\/core\.js["'];?\s*$/m, "");
if (mainBody === mainSrc) throw new Error("core import not found in main.js");

const bundle = `/* ГЛИБИНИ АРХІВУ — generated bundle. Edit js/core.js and js/main.js, then run: node tools/build.mjs */
(function () {
"use strict";
${coreBody}
const C = { ${exported.join(", ")} };
${mainBody}
})();
`;
writeFileSync(join(root, "game.js"), bundle);
console.log(`built game.js (${bundle.length} bytes, ${exported.length} core exports)`);
