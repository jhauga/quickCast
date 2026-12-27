#!/usr/bin/env node
// Checks config/keymap.json (or the file given) against its schema and the board's rules.
// Usage: node tools/validate-keymap.mjs [path/to/keymap.json]
import { resolve } from "node:path";
import { KEYMAP_PATH, readJson, rel, validateKeymap } from "./lib/config.mjs";

const path = process.argv[2] ? resolve(process.argv[2]) : KEYMAP_PATH;

let errors;
try {
  errors = validateKeymap(readJson(path));
} catch (error) {
  errors = [error.message];
}

if (errors.length) {
  console.error(`${rel(path)}: ${errors.length} problem(s)`);
  for (const message of errors) console.error(`  - ${message}`);
  process.exit(1);
}
console.log(`${rel(path)}: OK`);
