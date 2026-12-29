#!/usr/bin/env node
// Checks every file in config/: the key map, programs.json, services.json, the examples,
// and any personal files present on this computer.
// Usage: node tools/validate-config.mjs
import {
  CONFIG_DIR,
  EXAMPLES_DIR,
  KEYMAP_PATH,
  PROGRAMS_PATH,
  SERVICES_PATH,
  readJson,
  rel,
  validateKeymap,
  validatePersonalFolder,
  validatePrograms,
  validateServices,
} from "./lib/config.mjs";

const problems = [];
const checked = [];

function load(path) {
  checked.push(path);
  try {
    return readJson(path);
  } catch (error) {
    problems.push(error.message);
    return null;
  }
}

const keymap = load(KEYMAP_PATH);
const programs = load(PROGRAMS_PATH);
if (keymap) {
  const keymapErrors = validateKeymap(keymap);
  keymapErrors.forEach((message) => problems.push(`${rel(KEYMAP_PATH)}: ${message}`));
  if (programs && !keymapErrors.length) {
    validatePrograms(programs, keymap).forEach((message) => problems.push(`${rel(PROGRAMS_PATH)}: ${message}`));
  }
}

const services = load(SERVICES_PATH);
if (services) validateServices(services).forEach((message) => problems.push(`${rel(SERVICES_PATH)}: ${message}`));

for (const folder of [EXAMPLES_DIR, CONFIG_DIR]) {
  const result = validatePersonalFolder(folder);
  checked.push(...result.checked);
  problems.push(...result.errors);
}

for (const path of checked) console.log(`checked ${rel(path)}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):`);
  for (const message of problems) console.error(`  - ${message}`);
  process.exit(1);
}
console.log("config: OK");
