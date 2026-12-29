#!/usr/bin/env node
// Writes docs/key-map-cheat-sheet.md from config/keymap.json, config/programs.json,
// config/services.json and the test keys in laptop/lib/Keys.ahk, so the printed sheet
// always matches the remote.
// Usage:
//   node tools/cheat-sheet.mjs           check that the sheet is up to date
//   node tools/cheat-sheet.mjs --write   rewrite it
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { EXAMPLES_DIR, KEYMAP_PATH, PROGRAMS_PATH, ROOT, SERVICES_PATH, readJson, rel } from "./lib/config.mjs";
import { GRID } from "../hardware/case/remote-case.mjs";
import { ACTION_NAMES } from "../laptop/gui/js/actions.js";

export const SHEET_PATH = join(ROOT, "docs", "key-map-cheat-sheet.md");
const KEYS_AHK = join(ROOT, "laptop", "lib", "Keys.ahk");

// What an action does, in the words the Buttons screen uses.
const ACTION_TEXT = ACTION_NAMES;

// The video actions in the order the services table lists them.
const VIDEO_ACTIONS = ["playPause", "jumpBack", "jumpForward", "volumeUp", "volumeDown", "fullScreen", "exitFullScreen", "nextEpisode", "previousEpisode"];

// What the laptop does for an action with no key.
const WITHOUT_KEY = { fullScreen: "`F11`, the browser's own full screen" };

// Minimize and Close show the signs of a window's own buttons: a short line and an X.
const SHORT = { minimize: "─ Min", close: "✕ Close", playPause: "Play", preset1: "P1", preset2: "P2", preset3: "P3" };

function keyText(key) {
  const names = [...(key.modifiers ?? []).map((m) => m[0].toUpperCase() + m.slice(1)), key.send];
  return names.map((name) => `\`${name}\``).join(" + ");
}

// One table of the keys each service documents, with the general keys for other sites,
// then where each service's keys come from.
export function servicesTable(services) {
  const general = (action) => (services.general[action] ? keyText(services.general[action]) : (WITHOUT_KEY[action] ?? "None"));
  const header = ["Action", ...services.services.map((s) => s.name), "Other sites"];
  const rows = VIDEO_ACTIONS.map((action) => [
    ACTION_TEXT[`video.${action}`],
    ...services.services.map((s) => {
      const key = s.keys[action];
      if (!key) return general(action) === "None" ? "None" : `${general(action)}, not confirmed`;
      return key.note ? `${keyText(key)}, ${key.note}` : keyText(key);
    }),
    general(action),
  ]);
  const table = [header, header.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
  const sources = services.services.map((s) => {
    const pages = [...new Set(Object.values(s.keys).map((k) => `<${k.source}>, read ${k.read}`))];
    return `- **${s.name}:** ${pages.join("; ")}`;
  });
  return `${table}\n\nWhere each service's keys come from:\n\n${sources.join("\n")}`;
}

function describe(action) {
  if (typeof action === "string") return ACTION_TEXT[action] ?? action;
  if (action.press) return `Press: ${describe(action.press)}. Hold ${(action.holdMs ?? 2000) / 1000} s: ${describe(action.hold)}`;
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

export function cheatSheet(keymap, programs, services, tests, holdMs) {
  const blocks = programs.programs;
  const header = ["Button", "Key sent", "In quickCast", ...blocks.map((p) => p.name), "Test key"];
  const rows = keymap.buttons.map((button) => {
    // On quickCast's own screen, Minimize only shows a note, and Close closes the window of a
    // highlighted Quick Streaming tile.
    const IN_QUICKCAST = { "window.minimize": "A note only", "window.close": "On a Quick Streaming tile: close that window" };
    const inQuickCast = IN_QUICKCAST[button.action.press] ?? button.description;
    const elsewhere = blocks.map((p) => (button.id in p.buttons ? describe(p.buttons[button.id]) : button.action.press === "home" ? "Back to quickCast" : describe(button.action.press)));
    const test = tests.get(button.id);
    return [`**${button.name}**`, `\`${button.key}\``, inQuickCast, ...elsewhere, test ? `\`Ctrl\` + \`Alt\` + \`${test}\`` : ""];
  });
  const table = [header, header.map(() => "---"), ...rows].map((cells) => `| ${cells.join(" | ")} |`).join("\n");
  return `<!-- Generated from config/keymap.json, config/programs.json and config/services.json by tools/cheat-sheet.mjs. Do not edit: run npm run generate:cheat-sheet -->

# quickCast remote cheat sheet

\`\`\`text
${layout(keymap)}
\`\`\`

${table}

- **Hold Home** for about ${holdMs / 1000} seconds, wherever you are, to end the session: a video playing is paused, every window of the web browser closes, and the TV disconnects. The time can be changed in **Settings**.
- **Hold Left or Right** in a video for the previous or the next episode. Where the service offers no way to change it, a note says so and nothing happens.
- **Mouse mode:** the arrows move the pointer while held, **OK** clicks, and **Back** leaves mouse mode.
- **Other programs:** the arrows press the arrow keys, **OK** presses Enter and **Back** presses Escape. The other buttons do the same everywhere.
- **Streaming video:** on a video page of a streaming service, or with the web browser full screen. Each button presses the key that the service in front documents, from the table below.
- **Waking the remote:** any button except Mouse, Minimize and Close.
- **Test keys** work only in test mode, on the laptop's own keyboard.
- **This sheet shows the buttons as they come.** A button changed on the **Buttons** screen, in **Settings**, does what you chose there.

## Keys in streaming video

${servicesTable(services)}

**Other sites** get keys that many web video players use. They are not confirmed for any service. **None** means quickCast presses nothing there and shows a note.
`;
}

export function expected() {
  const holdMs = readJson(join(EXAMPLES_DIR, "settings.json")).homeHoldMs;
  return cheatSheet(readJson(KEYMAP_PATH), readJson(PROGRAMS_PATH), readJson(SERVICES_PATH), testKeys(readFileSync(KEYS_AHK, "utf8")), holdMs);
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
