#!/usr/bin/env node
// Writes esp32/include/keymap.h from config/keymap.json.
// Usage:
//   node tools/generate-keymap-h.mjs           write the header
//   node tools/generate-keymap-h.mjs --check   fail if the header is missing or out of date
// Options: --keymap <file> and --out <file> replace the default paths.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { HEADER_PATH, HID_USAGES, KEYMAP_PATH, readJson, rel, validateKeymap } from "./lib/config.mjs";

const hex = (value, width) => `0x${value.toString(16).toUpperCase().padStart(width, "0")}`;
const cString = (value) => `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

export function generateHeader(keymap) {
  const errors = validateKeymap(keymap);
  if (errors.length) throw new Error(`keymap.json is not valid:\n  - ${errors.join("\n  - ")}`);

  const rows = keymap.buttons.map((button) => {
    const hid = HID_USAGES[button.key];
    const page = hid.page === 0x07 ? "kPageKeyboard" : "kPageConsumer";
    const fields = [cString(button.id), cString(button.name), button.pin, page, hex(hid.usage, 2), button.wake];
    return { code: `  {${fields.join(", ")}},`, note: `${button.label}, ${button.key}` };
  });
  const width = Math.max(...rows.map((row) => row.code.length));

  let mask = 0n;
  for (const button of keymap.buttons) if (button.wake) mask |= 1n << BigInt(button.pin);

  return [
    "// keymap.h",
    "// Generated from config/keymap.json by tools/generate-keymap-h.mjs.",
    "// Do not edit. Change config/keymap.json, then run: npm run generate:keymap",
    "// Actions are not stored here. The laptop decides what each key does.",
    "",
    "#pragma once",
    "",
    "#include <stdint.h>",
    "",
    "namespace quickcast {",
    "",
    "// HID usage pages, from the USB HID Usage Tables.",
    "constexpr uint8_t kPageKeyboard = 0x07;",
    "constexpr uint8_t kPageConsumer = 0x0C;",
    "",
    "struct Button {",
    "  const char *id;",
    "  const char *name;",
    "  uint8_t pin;        // ESP32-S3 GPIO number",
    "  uint8_t usagePage;  // kPageKeyboard or kPageConsumer",
    "  uint16_t usage;     // HID usage ID on that page",
    "  bool wake;          // wakes the remote from deep sleep",
    "};",
    "",
    `constexpr uint8_t kButtonCount = ${keymap.buttons.length};`,
    "",
    "constexpr Button kButtons[kButtonCount] = {",
    "  // id, name, GPIO, HID page, HID usage, wakes    // board label, key",
    ...rows.map((row) => `${row.code.padEnd(width)}  // ${row.note}`),
    "};",
    "",
    "// GPIOs that wake the remote, for esp_sleep_enable_ext1_wakeup().",
    `constexpr uint64_t kWakePinMask = ${hex(mask, 16)}ULL;`,
    "",
    "}  // namespace quickcast",
    "",
  ].join("\n");
}

function option(argv, name, fallback) {
  const index = argv.indexOf(name);
  return index !== -1 && argv[index + 1] ? resolve(argv[index + 1]) : fallback;
}

function main(argv) {
  const check = argv.includes("--check");
  const keymapPath = option(argv, "--keymap", KEYMAP_PATH);
  const headerPath = option(argv, "--out", HEADER_PATH);
  let expected;
  try {
    expected = generateHeader(readJson(keymapPath));
  } catch (error) {
    console.error(error.message);
    return 1;
  }

  if (check) {
    let current = null;
    try {
      current = readFileSync(headerPath, "utf8").replace(/\r\n/g, "\n");
    } catch {
      // Missing header is reported below.
    }
    if (current !== expected) {
      console.error(`${rel(headerPath)} is ${current === null ? "missing" : "out of date"}. Run: npm run generate:keymap`);
      return 1;
    }
    console.log(`${rel(headerPath)}: up to date`);
    return 0;
  }

  mkdirSync(dirname(headerPath), { recursive: true });
  writeFileSync(headerPath, expected);
  console.log(`wrote ${rel(headerPath)}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
