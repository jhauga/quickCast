#!/usr/bin/env node
// Runs every repository check in order and reports each result.
// Usage: node tools/check.mjs
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "./lib/config.mjs";

const CHECKS = [
  { name: "config", args: [join("tools", "validate-config.mjs")] },
  { name: "keymap.h", args: [join("tools", "generate-keymap-h.mjs"), "--check"] },
  { name: "hardware", args: [join("tools", "hardware.mjs")] },
  { name: "case", args: [join("tools", "case.mjs")] },
  { name: "cheat sheet", args: [join("tools", "cheat-sheet.mjs")] },
  { name: "website copies", args: [join("tools", "site.mjs")] },
  { name: "links", args: [join("tools", "check-links.mjs")] },
  { name: "text", args: [join("tools", "check-text.mjs")] },
  { name: "screen", args: [join("tools", "gui-check.mjs")] },
];

let failed = 0;
for (const check of CHECKS) {
  const result = spawnSync(process.execPath, check.args, { cwd: ROOT, stdio: "inherit" });
  if (result.status !== 0) {
    failed += 1;
    console.error(`FAILED: ${check.name}\n`);
  }
}

if (failed) {
  console.error(`${failed} of ${CHECKS.length} checks failed`);
  process.exit(1);
}
console.log(`all ${CHECKS.length} checks passed`);
