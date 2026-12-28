#!/usr/bin/env node
// Checks every hardware file against config/keymap.json: the board's pin list, the
// Wokwi sketch, the Wokwi wiring, the hidden wires of the Wokwi pretend parts, the Wokwi
// guide's pin table, hardware/wiring.md and the breadboard layout in
// hardware/breadboard.md and hardware/breadboard.svg.
// Usage:
//   node tools/hardware.mjs           check
//   node tools/hardware.mjs --write   rewrite the generated parts of wiring.md and
//                                     breadboard.md, and breadboard.svg
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { KEYMAP_PATH, readJson, rel, validateKeymap } from "./lib/config.mjs";
import {
  WIRING_PATH,
  WOKWI_DIR,
  checkBoard,
  checkDiagram,
  checkPretendParts,
  checkSketch,
  checkWokwiReadme,
  fillGenerated,
  loadBoard,
} from "./lib/hardware.mjs";
import {
  BREADBOARD_DOC,
  BREADBOARD_GENERATED,
  BREADBOARD_SVG,
  breadboardLayout,
  breadboardSvg,
  checkBreadboard,
} from "./lib/breadboard.mjs";

const readText = (path) => (existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "");
const fillBreadboard = (text, keymap, board) => fillGenerated(text, keymap, board, BREADBOARD_GENERATED, "breadboard.md");

export function checkAll() {
  const keymap = readJson(KEYMAP_PATH);
  const keymapErrors = validateKeymap(keymap);
  if (keymapErrors.length) return keymapErrors.map((e) => `keymap.json: ${e}`);
  const board = loadBoard();
  const sketch = readFileSync(join(WOKWI_DIR, "src", "sketch.ino"), "utf8");
  const diagram = readJson(join(WOKWI_DIR, "diagram.json"));
  const errors = [
    ...checkBoard(keymap, board),
    ...checkSketch(keymap, sketch),
    ...checkDiagram(keymap, diagram),
    ...checkPretendParts(keymap, diagram, sketch),
    ...checkWokwiReadme(keymap, readFileSync(join(WOKWI_DIR, "README.md"), "utf8")),
  ];
  const wiring = readText(WIRING_PATH);
  if (fillGenerated(wiring, keymap, board) !== wiring) errors.push(`${rel(WIRING_PATH)} is out of date. Run: npm run generate:wiring`);
  const layout = breadboardLayout(keymap, board);
  errors.push(...checkBreadboard(layout, keymap).map((e) => `breadboard: ${e}`));
  const doc = readText(BREADBOARD_DOC);
  if (fillBreadboard(doc, keymap, board) !== doc) errors.push(`${rel(BREADBOARD_DOC)} is out of date. Run: npm run generate:wiring`);
  if (readText(BREADBOARD_SVG) !== breadboardSvg(layout)) errors.push(`${rel(BREADBOARD_SVG)} is out of date. Run: npm run generate:wiring`);
  return errors;
}

function main(argv) {
  if (argv.includes("--write")) {
    const keymap = readJson(KEYMAP_PATH);
    const board = loadBoard();
    writeFileSync(WIRING_PATH, fillGenerated(readText(WIRING_PATH), keymap, board));
    writeFileSync(BREADBOARD_DOC, fillBreadboard(readText(BREADBOARD_DOC), keymap, board));
    writeFileSync(BREADBOARD_SVG, breadboardSvg(breadboardLayout(keymap, board)));
    console.log(`wrote ${rel(WIRING_PATH)}, ${rel(BREADBOARD_DOC)} and ${rel(BREADBOARD_SVG)}`);
  }
  const errors = checkAll();
  if (errors.length) {
    console.error(`hardware: ${errors.length} problem(s)`);
    for (const message of errors) console.error(`  - ${message}`);
    return 1;
  }
  console.log("hardware: OK (board pins, Wokwi sketch, Wokwi wiring, Wokwi pretend parts, Wokwi guide, wiring.md, breadboard layout)");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
