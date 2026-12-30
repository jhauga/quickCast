#!/usr/bin/env node
// Checks every hardware file against config/keymap.json: the board's pin list, the
// Wokwi sketch, the Wokwi wiring, the hidden wires of the Wokwi pretend parts, the Wokwi
// guide's pin table, hardware/wiring.md, the breadboard layout in
// hardware/breadboard.md and hardware/breadboard.svg, and the ESP32 dev board: its pin
// table and its layout in hardware/breadboard-dev-board.md and .svg. And the breadboard
// mockup: one picture for each layout, in docs/assets/mockup, drawn from the art in
// hardware/mockup/art.
// Usage:
//   node tools/hardware.mjs           check
//   node tools/hardware.mjs --write   rewrite the generated parts of wiring.md and both
//                                     breadboard guides, both drawings and both mockup
//                                     pictures
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
import { MOCKUP_DIR, checkMockup, checkPicture, loadArt, mockupPath, mockupScene, mockupSvg } from "./lib/mockup.mjs";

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

// One layout's mockup: where its picture goes, the picture, and what is wrong with it.
function mockupParts(layout) {
  const art = loadArt(layout.profile);
  const scene = mockupScene(layout, art);
  const svg = scene.board ? mockupSvg(scene, art) : "";
  return { path: mockupPath(layout.profile), svg, errors: [...checkMockup(scene), ...checkPicture(svg)] };
}

function checkMockupFile(layout, label) {
  const { path, svg, errors } = mockupParts(layout);
  const out = errors.map((e) => `${label}: ${e}`);
  if (svg && readText(path) !== svg) out.push(`${rel(path)} is out of date. Run: npm run generate:wiring`);
  return out;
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
  errors.push(...checkMockupFile(layout, "mockup"));

  const dev = devBoardParts(keymap);
  errors.push(...dev.errors.map((e) => `dev board: ${e}`));
  if (dev.layout) {
    errors.push(...checkBreadboard(dev.layout, dev.devKeymap).map((e) => `dev board breadboard: ${e}`));
    const devDoc = readText(DEV_BREADBOARD_DOC);
    if (fillDevBreadboard(devDoc, dev.devKeymap, dev.board) !== devDoc) errors.push(`${rel(DEV_BREADBOARD_DOC)} is out of date. Run: npm run generate:wiring`);
    if (readText(DEV_BREADBOARD_SVG) !== breadboardSvg(dev.layout)) errors.push(`${rel(DEV_BREADBOARD_SVG)} is out of date. Run: npm run generate:wiring`);
    errors.push(...checkMockupFile(dev.layout, "dev board mockup"));
  }
  return errors;
}

function main(argv) {
  if (argv.includes("--write")) {
    const keymap = readJson(KEYMAP_PATH);
    const board = loadBoard();
    writeFileSync(WIRING_PATH, fillGenerated(readText(WIRING_PATH), keymap, board));
    writeFileSync(BREADBOARD_DOC, fillBreadboard(readText(BREADBOARD_DOC), keymap, board));
    const layout = breadboardLayout(keymap, board);
    writeFileSync(BREADBOARD_SVG, breadboardSvg(layout));
    const dev = devBoardParts(keymap);
    if (dev.layout) {
      writeFileSync(DEV_BREADBOARD_DOC, fillDevBreadboard(readText(DEV_BREADBOARD_DOC), dev.devKeymap, dev.board));
      writeFileSync(DEV_BREADBOARD_SVG, breadboardSvg(dev.layout));
    }
    // A picture whose art does not fit is not written: the check below says why.
    mkdirSync(MOCKUP_DIR, { recursive: true });
    const pictures = [layout, dev.layout].filter(Boolean).map(mockupParts).filter((picture) => picture.svg);
    for (const picture of pictures) writeFileSync(picture.path, picture.svg);
    console.log(`wrote ${[WIRING_PATH, BREADBOARD_DOC, BREADBOARD_SVG, DEV_BREADBOARD_DOC, DEV_BREADBOARD_SVG, ...pictures.map((picture) => picture.path)].map(rel).join(", ")}`);
  }
  const errors = checkAll();
  if (errors.length) {
    console.error(`hardware: ${errors.length} problem(s)`);
    for (const message of errors) console.error(`  - ${message}`);
    return 1;
  }
  console.log("hardware: OK (board pins, Wokwi sketch, Wokwi wiring, Wokwi pretend parts, Wokwi guide, wiring.md, breadboard layout, dev board pins, dev board layout, breadboard mockup)");
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
