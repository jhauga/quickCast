#!/usr/bin/env node
// Checks every hardware file against config/keymap.json: the board's pin list, the
// Wokwi sketch, the Wokwi wiring, the hidden wires of the Wokwi pretend parts, the Wokwi
// guide's pin table, hardware/wiring.md, the breadboard layout in
// hardware/breadboard.md and hardware/breadboard.svg, and the ESP32 dev board: its pin
// table and its layout in hardware/breadboard-dev-board.md and .svg.
// Usage:
//   node tools/hardware.mjs           check
//   node tools/hardware.mjs --write   rewrite the generated parts of wiring.md and both
//                                     breadboard guides, and both pictures
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { KEYMAP_PATH, readJson, rel, validateKeymap } from "./lib/config.mjs";
import {
  WIRING_PATH,
  WOKWI_DIR,
  checkBoard,
  checkDevBoard,
  checkDiagram,
  checkPretendParts,
  checkSketch,
  checkWokwiReadme,
  devBoardKeymap,
  fillGenerated,
  loadBoard,
  loadDevBoard,
} from "./lib/hardware.mjs";
import {
  BREADBOARD_DOC,
  BREADBOARD_GENERATED,
  BREADBOARD_SVG,
  DEV_BOARD_LAYOUT,
  DEV_BREADBOARD_DOC,
  DEV_BREADBOARD_GENERATED,
  DEV_BREADBOARD_SVG,
  breadboardLayout,
  breadboardSvg,
  checkBreadboard,
} from "./lib/breadboard.mjs";

const readText = (path) => (existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : "");
const fillBreadboard = (text, keymap, board) => fillGenerated(text, keymap, board, BREADBOARD_GENERATED, "breadboard.md");
const fillDevBreadboard = (text, keymap, board) => fillGenerated(text, keymap, board, DEV_BREADBOARD_GENERATED, "breadboard-dev-board.md");

// The dev board's errors, or its key map and layout when it has none.
function devBoardParts(keymap) {
  const board = loadDevBoard();
  const errors = checkDevBoard(keymap, board);
  if (errors.length) return { errors };
  const devKeymap = devBoardKeymap(keymap, board);
  return { errors, board, devKeymap, layout: breadboardLayout(devKeymap, board, DEV_BOARD_LAYOUT) };
}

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

  const dev = devBoardParts(keymap);
  errors.push(...dev.errors.map((e) => `dev board: ${e}`));
  if (dev.layout) {
    errors.push(...checkBreadboard(dev.layout, dev.devKeymap).map((e) => `dev board breadboard: ${e}`));
    const devDoc = readText(DEV_BREADBOARD_DOC);
    if (fillDevBreadboard(devDoc, dev.devKeymap, dev.board) !== devDoc) errors.push(`${rel(DEV_BREADBOARD_DOC)} is out of date. Run: npm run generate:wiring`);
    if (readText(DEV_BREADBOARD_SVG) !== breadboardSvg(dev.layout)) errors.push(`${rel(DEV_BREADBOARD_SVG)} is out of date. Run: npm run generate:wiring`);
  }
  return errors;
}

function main(argv) {
  if (argv.includes("--write")) {
    const keymap = readJson(KEYMAP_PATH);
    const board = loadBoard();
    writeFileSync(WIRING_PATH, fillGenerated(readText(WIRING_PATH), keymap, board));
    writeFileSync(BREADBOARD_DOC, fillBreadboard(readText(BREADBOARD_DOC), keymap, board));
    writeFileSync(BREADBOARD_SVG, breadboardSvg(breadboardLayout(keymap, board)));
    const dev = devBoardParts(keymap);
    if (dev.layout) {
      writeFileSync(DEV_BREADBOARD_DOC, fillDevBreadboard(readText(DEV_BREADBOARD_DOC), dev.devKeymap, dev.board));
      writeFileSync(DEV_BREADBOARD_SVG, breadboardSvg(dev.layout));
    }
    console.log(`wrote ${rel(WIRING_PATH)}, ${rel(BREADBOARD_DOC)}, ${rel(BREADBOARD_SVG)}, ${rel(DEV_BREADBOARD_DOC)} and ${rel(DEV_BREADBOARD_SVG)}`);
  }
  const errors = checkAll();
  if (errors.length) {
    console.error(`hardware: ${errors.length} problem(s)`);
    for (const message of errors) console.error(`  - ${message}`);
    return 1;
  }
  console.log("hardware: OK (board pins, Wokwi sketch, Wokwi wiring, Wokwi pretend parts, Wokwi guide, wiring.md, breadboard layout, dev board pins, dev board layout)");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
