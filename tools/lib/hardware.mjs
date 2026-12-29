// Checks that every hardware file agrees with config/keymap.json, and writes the
// generated parts of hardware/wiring.md.
import { join } from "node:path";
import { ROOT, readJson } from "./config.mjs";

export const HARDWARE_DIR = join(ROOT, "hardware");
export const BOARD_PATH = join(HARDWARE_DIR, "feather-esp32-s3.json");
export const DEV_BOARD_PATH = join(HARDWARE_DIR, "esp32-devkit-v1.json");
export const WIRING_PATH = join(HARDWARE_DIR, "wiring.md");
export const WOKWI_DIR = join(HARDWARE_DIR, "wokwi");

// The key text the Wokwi sketch prints for each key map key.
const SKETCH_KEYS = { Media_Play_Pause: "Media play/pause", Volume_Up: "Media volume up", Volume_Down: "Media volume down", Volume_Mute: "Media mute", Pause: "Pause", Browser_Stop: "Browser stop" };

export function loadBoard() {
  return readJson(BOARD_PATH);
}

// Where each labelled pin is: row, position from the USB end, printed text and GPIO.
export function boardPins(board) {
  const pins = new Map();
  for (const [row, header] of Object.entries(board.headers)) {
    header.pins.forEach((pin, index) => {
      pins.set(pin.signal, { ...pin, row, position: index + 1, count: header.pins.length });
    });
  }
  return pins;
}

export function checkBoard(keymap, board) {
  const errors = [];
  const pins = boardPins(board);
  for (const button of keymap.buttons) {
    const pin = pins.get(button.label);
    if (!pin) errors.push(`${button.name}: the board has no pin labelled ${button.label}`);
    else if (pin.gpio !== button.pin) errors.push(`${button.name}: ${button.label} is GPIO ${pin.gpio} on the board, but keymap.json says GPIO ${button.pin}`);
  }
  return errors;
}

// ---- The ESP32 dev board ----

// The second board, for breadboards only: its own pin for each button, from
// esp32-devkit-v1.json. The names and keys still come from keymap.json.
export function loadDevBoard() {
  return readJson(DEV_BOARD_PATH);
}

// Every button on the dev board's pin table: a pin the board brings out, a GPIO with a
// pull-up inside the chip, none the chip needs for itself, and no pin used twice.
export function checkDevBoard(keymap, board) {
  const errors = [];
  const pins = boardPins(board);
  const noPullUp = new Set(board.noPullUp.pins);
  const reserved = new Map(board.reservedPins.map((r) => [r.pin, r.reason]));
  const ids = new Set(keymap.buttons.map((b) => b.id));
  for (const id of Object.keys(board.buttons)) {
    if (!ids.has(id)) errors.push(`the dev board's pin table has "${id}", which keymap.json does not`);
  }
  for (const source of [board.noPullUp.source, ...board.reservedPins.map((r) => r.source)]) {
    if (!board.sources[source]) errors.push(`the dev board names the source "${source}", which its sources do not list`);
  }
  const used = new Map();
  for (const button of keymap.buttons) {
    const label = board.buttons[button.id];
    const pin = label && pins.get(label);
    if (!label) errors.push(`${button.name}: the dev board's pin table has no pin for it`);
    else if (!pin) errors.push(`${button.name}: the dev board has no pin printed ${label}`);
    else if (pin.gpio === undefined) errors.push(`${button.name}: ${label} on the dev board is not a GPIO pin`);
    if (pin?.gpio === undefined) continue;
    if (used.has(pin.gpio)) errors.push(`${button.name} and ${used.get(pin.gpio)} both use GPIO ${pin.gpio} on the dev board`);
    used.set(pin.gpio, button.name);
    if (noPullUp.has(pin.gpio)) errors.push(`${button.name}: GPIO ${pin.gpio} (${label}) is ${board.noPullUp.reason}`);
    if (reserved.has(pin.gpio)) errors.push(`${button.name}: GPIO ${pin.gpio} (${label}) is left alone: ${reserved.get(pin.gpio)}`);
  }
  return errors;
}

// A copy of the key map with the dev board's pin in each button. Nothing wakes the dev
// board, because it never sleeps.
export function devBoardKeymap(keymap, board) {
  const errors = checkDevBoard(keymap, board);
  if (errors.length) throw new Error(`esp32-devkit-v1.json is not valid:\n  - ${errors.join("\n  - ")}`);
  const pins = boardPins(board);
  return {
    ...keymap,
    board: { name: board.board, reservedPins: board.reservedPins.map(({ pin, reason }) => ({ pin, reason })) },
    buttons: keymap.buttons.map((button) => {
      const label = board.buttons[button.id];
      return { ...button, label, pin: pins.get(label).gpio, wake: false };
    }),
  };
}

// ---- The Wokwi sketch's button table ----

export function sketchButtons(text) {
  const rows = [];
  for (const m of text.matchAll(/^\s*\{"([^"]+)",\s*(\d+),\s*"([^"]+)",\s*(true|false),/gm)) {
    rows.push({ name: m[1], pin: Number(m[2]), key: m[3], wake: m[4] === "true" });
  }
  return rows;
}

export function checkSketch(keymap, text) {
  const errors = [];
  const rows = sketchButtons(text);
  if (rows.length !== keymap.buttons.length) errors.push(`sketch.ino lists ${rows.length} buttons, keymap.json has ${keymap.buttons.length}`);
  keymap.buttons.forEach((button, index) => {
    const row = rows[index];
    if (!row) return;
    const key = SKETCH_KEYS[button.key] ?? button.key;
    if (row.name !== button.name) errors.push(`sketch.ino button ${index + 1} is "${row.name}", keymap.json has "${button.name}"`);
    if (row.pin !== button.pin) errors.push(`sketch.ino: ${button.name} is on GPIO ${row.pin}, keymap.json says ${button.pin}`);
    if (row.key !== key) errors.push(`sketch.ino: ${button.name} sends "${row.key}", keymap.json says "${key}"`);
    if (row.wake !== button.wake) errors.push(`sketch.ino: ${button.name} wake is ${row.wake}, keymap.json says ${button.wake}`);
  });
  return errors;
}

// ---- The Wokwi wiring ----

// Groups every connected pin. A pushbutton's two "1" legs are joined inside it, and so
// are its two "2" legs. Every GND pin on the board is the same ground.
export function wiringGroups(diagram) {
  const parent = new Map();
  const find = (node) => {
    if (!parent.has(node)) parent.set(node, node);
    while (parent.get(node) !== node) node = parent.get(node);
    return node;
  };
  const join = (a, b) => parent.set(find(a), find(b));
  const normal = (node) => (/^esp:GND(\.\d+)?$/.test(node) ? "esp:GND" : node);
  for (const part of diagram.parts) {
    if (part.type === "wokwi-pushbutton") {
      join(`${part.id}:1.l`, `${part.id}:1.r`);
      join(`${part.id}:2.l`, `${part.id}:2.r`);
    }
  }
  for (const [from, to] of diagram.connections) join(normal(from), normal(to));
  return (node) => find(normal(node));
}

export function checkDiagram(keymap, diagram) {
  const errors = [];
  const group = wiringGroups(diagram);
  const buttons = diagram.parts.filter((p) => p.type === "wokwi-pushbutton");
  const espPins = new Set(diagram.connections.flat().filter((n) => typeof n === "string" && /^esp:\d+$/.test(n)));
  if (buttons.length !== keymap.buttons.length) errors.push(`diagram.json has ${buttons.length} pushbuttons, keymap.json has ${keymap.buttons.length}`);
  const ground = group("esp:GND");
  const used = new Set();
  for (const button of keymap.buttons) {
    const pinNode = `esp:${button.pin}`;
    if (!espPins.has(pinNode)) {
      errors.push(`diagram.json: nothing is wired to GPIO ${button.pin} for ${button.name}`);
      continue;
    }
    const wired = buttons.filter((part) => group(`${part.id}:1.l`) === group(pinNode));
    if (wired.length !== 1) {
      errors.push(`diagram.json: GPIO ${button.pin} (${button.name}) is wired to ${wired.length} buttons`);
      continue;
    }
    const part = wired[0];
    used.add(part.id);
    if (group(`${part.id}:2.l`) !== ground) errors.push(`diagram.json: the other leg of ${part.id} (${button.name}) does not reach GND`);
    if (group(pinNode) === ground) errors.push(`diagram.json: GPIO ${button.pin} (${button.name}) is wired straight to GND`);
    const others = [...espPins].filter((node) => node !== pinNode && group(node) === group(pinNode));
    if (others.length) errors.push(`diagram.json: GPIO ${button.pin} (${button.name}) is joined to ${others.join(", ")}`);
  }
  for (const part of buttons) if (!used.has(part.id)) errors.push(`diagram.json: ${part.id} is not wired to any key map pin`);
  return errors;
}

// ---- The Wokwi pretend parts: the screen, the battery slider and the laptop light ----

// The sketch's name for each pretend part's pin, and the part pin it is wired to.
const PRETEND_PINS = [
  ["LAPTOP_LED", "laptopLed:A"],
  ["BATTERY_SLIDER", "battery:SIG"],
  ["TV_SCK", "tv:SCK"],
  ["TV_MOSI", "tv:MOSI"],
  ["TV_DC", "tv:D/C"],
  ["TV_CS", "tv:CS"],
];
const LIGHT_GROUND = "laptopLed:C";

// Every `const int NAME = number` in the sketch, also where one line declares several.
export function sketchPins(text) {
  const pins = new Map();
  for (const line of text.matchAll(/^const int ([^;]+);/gm)) {
    for (const item of line[1].split(",")) {
      const m = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(\d+)\s*$/.exec(item);
      if (m) pins.set(m[1], Number(m[2]));
    }
  }
  return pins;
}

// A pretend part is any part that is not the board, a pushbutton or a note. Its wires are
// hidden in the picture, so these rules do what looking at the picture no longer can:
// the wires of pretend parts are hidden and real wires never are, no pretend part shares a
// button's pin, the sketch and the picture agree on each pin, and the light reaches GND.
export function checkPretendParts(keymap, diagram, sketch) {
  const errors = [];
  const types = new Map(diagram.parts.map((part) => [part.id, part.type]));
  const kind = (node) => {
    const id = node.split(":")[0];
    if (id.startsWith("$")) return "monitor"; // the Serial Monitor is not a part
    const type = types.get(id);
    if (!type) return "unknown";
    if (type.startsWith("board-")) return "board";
    if (type === "wokwi-pushbutton") return "button";
    if (type === "wokwi-text") return "note";
    return "pretend";
  };
  const group = wiringGroups(diagram);
  const pretendPins = new Set();
  for (const [from, to, colour] of diagram.connections) {
    const kinds = [kind(from), kind(to)];
    const wire = `the wire from ${from} to ${to}`;
    if (kinds.includes("unknown")) errors.push(`diagram.json: ${wire} names a part that is not in the picture`);
    if (kinds.includes("pretend")) {
      if (colour !== "") errors.push(`diagram.json: ${wire} shows in ${colour}. A wire to a pretend part is hidden with an empty colour`);
    } else if (kinds.includes("button") && kinds.every((k) => k === "button" || k === "board") && !colour) {
      errors.push(`diagram.json: ${wire} is hidden. A real wire always has a colour`);
    }
    if (kinds[0] === "pretend") pretendPins.add(from);
    if (kinds[1] === "pretend") pretendPins.add(to);
  }
  for (const node of pretendPins) {
    for (const button of keymap.buttons) {
      if (group(node) === group(`esp:${button.pin}`)) errors.push(`diagram.json: ${node} is wired to GPIO ${button.pin}, which keymap.json gives to ${button.name}`);
    }
  }
  const pins = sketchPins(sketch);
  for (const [name, node] of PRETEND_PINS) {
    if (!pins.has(name)) {
      errors.push(`sketch.ino: no pin is named ${name}`);
      continue;
    }
    const wired = diagram.connections.filter((c) => c[0] === node || c[1] === node).map((c) => (c[0] === node ? c[1] : c[0]));
    if (wired.length !== 1 || wired[0] !== `esp:${pins.get(name)}`) {
      errors.push(`diagram.json: ${node} is wired to ${wired.join(" and ") || "nothing"}, but sketch.ino has ${name} = ${pins.get(name)}`);
    }
  }
  if (group(LIGHT_GROUND) !== group("esp:GND")) errors.push(`diagram.json: ${LIGHT_GROUND} does not reach GND`);
  return errors;
}

// ---- The pin table in hardware/wokwi/README.md ----

export function readmePins(text) {
  const rows = [];
  for (const m of text.matchAll(/^\|\s*([^|`]+?)\s*\|\s*`(\d+)`\s*\|\s*`([A-Z0-9]+)`\s*\|\s*$/gm)) {
    rows.push({ name: m[1], pin: Number(m[2]), label: m[3] });
  }
  return rows;
}

export function checkWokwiReadme(keymap, text) {
  const errors = [];
  const rows = new Map(readmePins(text).map((row) => [row.name, row]));
  for (const button of keymap.buttons) {
    const row = rows.get(button.name);
    if (!row) errors.push(`wokwi/README.md: no row for ${button.name}`);
    else if (row.pin !== button.pin || row.label !== button.label) {
      errors.push(`wokwi/README.md: ${button.name} is ${row.pin}/${row.label}, keymap.json says ${button.pin}/${button.label}`);
    }
  }
  return errors;
}

// ---- Generated parts of hardware/wiring.md ----

export function printedLabel(board, label) {
  return boardPins(board).get(label)?.printed ?? label;
}

const ROW_NAMES = { long: "16-pin row", short: "12-pin row" };

export function pinTable(keymap, board) {
  const pins = boardPins(board);
  const lines = [
    "| Button | Board label | Printed on the board | Where | GPIO | Key sent | Wakes the remote |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const button of keymap.buttons) {
    const pin = pins.get(button.label);
    const where = pin ? `${ROW_NAMES[pin.row]}, pin ${pin.position} from the USB end` : "TODO: not on the board";
    lines.push(`| ${button.name} | \`${button.label}\` | \`${pin?.printed ?? "?"}\` | ${where} | ${button.pin} | \`${button.key}\` | ${button.wake ? "Yes" : "No"} |`);
  }
  return lines.join("\n");
}

export function drawing(keymap, board) {
  const pins = boardPins(board);
  const width = Math.max(...keymap.buttons.map((b) => b.name.length));
  const left = keymap.buttons.map((b) => `${pins.get(b.label)?.printed ?? b.label} (GPIO ${b.pin})`);
  const leftWidth = Math.max(...left.map((s) => s.length));
  // Columns: the board's right edge "|" and the ground wire "+" line up on every row.
  const border = `  +${"-".repeat(leftWidth + 3)}+`;
  const lines = ["  Feather ESP32-S3", border];
  keymap.buttons.forEach((button, index) => {
    lines.push(`  | ${left[index].padStart(leftWidth)} o|----[ ${button.name.padEnd(width)} ]----+`);
  });
  lines.push(`  | ${" ".repeat(leftWidth + 2)}|${" ".repeat(width + 12)}|`);
  lines.push(`  | ${"GND".padStart(leftWidth)} o|${"-".repeat(width + 12)}+`);
  lines.push(border);
  return ["```text", ...lines, "```"].join("\n");
}

const MARK = (name, edge) => `<!-- generated:${name}:${edge} -->`;

export const GENERATED = {
  "pin-table": pinTable,
  drawing,
};

export function fillGenerated(text, keymap, board, generators = GENERATED, file = "wiring.md") {
  let out = text;
  for (const [name, make] of Object.entries(generators)) {
    const start = MARK(name, "start");
    const end = MARK(name, "end");
    const a = out.indexOf(start);
    const b = out.indexOf(end);
    if (a === -1 || b === -1 || b < a) throw new Error(`${file} is missing the ${name} markers`);
    out = `${out.slice(0, a + start.length)}\n${make(keymap, board)}\n${out.slice(b)}`;
  }
  return out;
}
