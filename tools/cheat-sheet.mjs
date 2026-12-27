#!/usr/bin/env node
// Writes docs/key-map-cheat-sheet.md from config/keymap.json, config/programs.json and the
// test keys in laptop/lib/Keys.ahk, so the printed sheet always matches the remote.
// Usage:
//   node tools/cheat-sheet.mjs           check that the sheet is up to date
//   node tools/cheat-sheet.mjs --write   rewrite it
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { EXAMPLES_DIR, KEYMAP_PATH, PROGRAMS_PATH, ROOT, readJson, rel } from "./lib/config.mjs";
import { GRID } from "../hardware/case/remote-case.mjs";

export const SHEET_PATH = join(ROOT, "docs", "key-map-cheat-sheet.md");
const KEYS_AHK = join(ROOT, "laptop", "lib", "Keys.ahk");

// What an action does in another program. Inside quickCast, the key map's description is used.
const ACTION_TEXT = {
  "move.up": "Up arrow",
  "move.down": "Down arrow",
  "move.left": "Left arrow",
  "move.right": "Right arrow",
  select: "Enter",
  back: "Escape",
  home: "Back to quickCast",
  "tv.connect": "Connect the TV",
  "tv.disconnect": "Disconnect the TV",
  "mouse.toggle": "Mouse mode on or off",
  "bookmark.save": "Save the page",
  "preset.1": "Run preset 1",
  "preset.2": "Run preset 2",
  "preset.3": "Run preset 3",
  "media.playPause": "Play or pause",
  "media.volumeUp": "Louder",
  "media.volumeDown": "Quieter",
  "browser.back": "Back a page",
  "browser.nextTab": "Next tab",
  "video.exitFullScreenThenBack": "Leave full screen, then back",
  none: "Nothing",
};

const SHORT = { volumeDown: "Vol-", volumeUp: "Vol+", playPause: "Play", preset1: "P1", preset2: "P2", preset3: "P3" };

function describe(action) {
  if (typeof action === "string") return ACTION_TEXT[action] ?? action;
  const modifiers = (action.modifiers ?? []).map((m) => m[0].toUpperCase() + m.slice(1));
  return [...modifiers, action.send].join(" + ") + " key";
}

export function testKeys(text) {
  const block = text.slice(text.indexOf("TEST_KEYS := Map("), text.indexOf(")", text.indexOf("TEST_KEYS := Map(")));
  const pairs = [...block.matchAll(/"(\w+)", "([^"]+)"/g)].map((m) => [m[1], m[2]]);
  return new Map(pairs);
}

function center(text, width) {
  const left = Math.max(Math.floor((width - text.length) / 2), 0);
  return " ".repeat(left) + text + " ".repeat(Math.max(width - text.length - left, 0));
}

function layout(keymap) {
  const names = new Map(keymap.buttons.map((b) => [b.id, SHORT[b.id] ?? b.name]));
  const cell = (id) => (id ? `[${center(names.get(id) ?? id, 8)}]` : " ".repeat(10));
  return GRID.map((row) => `  ${row.map(cell).join(" ")}`.trimEnd()).join("\n");
}

export function cheatSheet(keymap, programs, tests, holdMs) {
  const blocks = programs.programs;
  const header = ["Button", "Key sent", "In quickCast", ...blocks.map((p) => p.name), "Test key"];
  const rows = keymap.buttons.map((button) => {
    const inQuickCast = button.action.hold ? `${button.description}` : button.description;
    const elsewhere = blocks.map((p) => (button.id in p.buttons ? describe(p.buttons[button.id]) : button.action.press === "home" ? "Back to quickCast" : describe(button.action.press)));
    const test = tests.get(button.id);
    return [`**${button.name}**`, `\`${button.key}\``, inQuickCast, ...elsewhere, test ? `\`Ctrl\` + \`Alt\` + \`${test}\`` : ""];
  });
  const table = [header, header.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
  return `<!-- Generated from config/keymap.json and config/programs.json by tools/cheat-sheet.mjs. Do not edit: run npm run generate:cheat-sheet -->

# quickCast remote cheat sheet

\`\`\`text
${layout(keymap)}
\`\`\`

${table}

- **Hold Home** for about ${holdMs / 1000} seconds to disconnect the TV, wherever you are. The time can be changed in **Settings**.
- **Mouse mode:** the arrows move the pointer while held, **OK** clicks, and **Back** leaves mouse mode.
- **Other programs:** the arrows press the arrow keys, **OK** presses Enter and **Back** presses Escape. The other buttons do the same everywhere.
- **Netflix:** in the player, Left and Right skip 10 seconds, and Up and Down change the volume.
- **Waking the remote:** any button except Mouse, Volume up and Volume down.
- **Test keys** work only in test mode, on the laptop's own keyboard.
`;
}

export function expected() {
  const holdMs = readJson(join(EXAMPLES_DIR, "settings.json")).homeHoldMs;
  return cheatSheet(readJson(KEYMAP_PATH), readJson(PROGRAMS_PATH), testKeys(readFileSync(KEYS_AHK, "utf8")), holdMs);
}

function main(argv) {
  const text = expected();
  if (argv.includes("--write")) {
    writeFileSync(SHEET_PATH, text);
    console.log(`wrote ${rel(SHEET_PATH)}`);
    return 0;
  }
  let current = "";
  try {
    current = readFileSync(SHEET_PATH, "utf8").replace(/\r\n/g, "\n");
  } catch {
    // Missing: reported below.
  }
  if (current !== text) {
    console.error(`${rel(SHEET_PATH)} is out of date. Run: npm run generate:cheat-sheet`);
    return 1;
  }
  console.log(`${rel(SHEET_PATH)}: up to date`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
