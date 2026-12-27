// The breadboard layout for trying the remote before anything is soldered: where the
// board, each button and each jumper wire go on two full-size breadboards. Worked out
// from config/keymap.json and feather-esp32-s3.json, drawn as hardware/breadboard.svg,
// and checked: every hole is used once, nothing overlaps, every wire reaches, and each
// button joins only its own pin to GND, whichever way round the button sits.
import { join } from "node:path";
import { HARDWARE_DIR } from "./hardware.mjs";

export const BREADBOARD_DOC = join(HARDWARE_DIR, "breadboard.md");
export const BREADBOARD_SVG = join(HARDWARE_DIR, "breadboard.svg");

const PITCH = 2.54; // mm between neighbouring holes

// A full-size breadboard, Adafruit 239: 830 holes, the usual 63 numbered rows of 10 plus
// four 50-hole power rails. 55 mm wide, from its product page.
export const BREADBOARD = { rows: 63, widthMm: 55 };

// Hole columns, in pitches. A row's a to e are joined, and so are its f to j. The middle
// gap is 3 pitches wide.
export const COLUMNS = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 7, g: 8, h: 9, i: 10, j: 11 };
// The power rails beside each side. Only the ground rails (marked -) are used.
const RAILS = { "left-ground": -4, "left-power": -3, "right-power": 14, "right-ground": 15 };
const EDGE_LEFT = 5.5 - BREADBOARD.widthMm / PITCH / 2;
const EDGE_RIGHT = 5.5 + BREADBOARD.widthMm / PITCH / 2;

// The 12 mm buttons, Adafruit 1119, sit across the middle gap with legs in columns d and
// g, two rows apart. Opposite corners only join while the button is pressed, so the pin
// wire goes to one corner's row and the ground wire to the other's.
export const BUTTON = { sizeMm: 12, legColumns: ["d", "g"], legRows: 2, pinColumn: "j", groundColumn: "a" };

// The board sits on breadboard 2, USB-C end towards row 1, with its 16-pin row in column
// c, facing breadboard 1. Buttons wired to the 16-pin row go on breadboard 1, and buttons
// wired to the 12-pin row go below the board, so no wire crosses a button.
const FEATHER = { breadboard: 1, firstRow: 3, longColumn: "c" };
const BUTTONS_FOR_HEADER = { long: 0, short: 1 };
const LINK_ROW = 63; // where the two ground rails are joined

const GAP_MM = 0.5; // the least space between two parts
export const MAX_WIRE_MM = 120; // a 150 mm jumper wire, less the bends into both holes

const snap = (value) => Math.round(value * 1000) / 1000;
const side = (column) => (COLUMNS[column] < 5 ? "left" : "right");
const columnAt = (x) => Object.keys(COLUMNS).find((name) => COLUMNS[name] === snap(x));
const name = (index) => `Breadboard ${index + 1}`;

// Rows where a button's top leg can go on one breadboard: its body starts at or after
// firstTop and ends within the breadboard.
function slots(firstTop) {
  const half = BUTTON.sizeMm / 2 / PITCH;
  const centre = BUTTON.legRows / 2;
  const step = Math.ceil((BUTTON.sizeMm + GAP_MM) / PITCH);
  const out = [];
  for (let row = Math.ceil(snap(firstTop + half - centre)); row + BUTTON.legRows <= BREADBOARD.rows && row + centre + half <= BREADBOARD.rows + 1; row += step) {
    out.push(row);
  }
  return out;
}

export function breadboardLayout(keymap, board) {
  const errors = [];
  const { long } = board.headers;
  const toRow = (x) => snap(FEATHER.firstRow + (x - long.firstX) / PITCH);
  const toColumn = (y) => snap(COLUMNS[FEATHER.longColumn] + (y - long.y) / PITCH);

  const feather = {
    breadboard: FEATHER.breadboard,
    top: toRow(0),
    bottom: toRow(board.outline.length),
    left: toColumn(0),
    right: toColumn(board.outline.width),
    pins: [],
  };
  for (const [header, data] of Object.entries(board.headers)) {
    const column = columnAt(toColumn(data.y));
    if (!column) errors.push(`the board's ${header} pin row does not land on a column of holes`);
    data.pins.forEach((pin, index) => {
      feather.pins.push({ ...pin, header, hole: { breadboard: feather.breadboard, row: toRow(data.firstX + index * PITCH), column } });
    });
  }

  // The free hole beside a pin, on the side away from the board.
  const besidePin = (pin) => ({ ...pin.hole, column: side(pin.hole.column) === "left" ? "a" : "j" });

  const free = [slots(0.5), slots(feather.bottom + GAP_MM / PITCH)];
  const buttons = [];
  const wires = [];
  for (const button of keymap.buttons) {
    const pin = feather.pins.find((p) => p.signal === button.label);
    if (!pin) {
      errors.push(`${button.name}: the board has no pin labelled ${button.label}`);
      continue;
    }
    const breadboard = BUTTONS_FOR_HEADER[pin.header];
    const row = free[breadboard].shift();
    if (row === undefined) {
      errors.push(`${button.name}: no room left on ${name(breadboard)}`);
      continue;
    }
    const legs = [];
    for (const legRow of [row, row + BUTTON.legRows]) {
      for (const column of BUTTON.legColumns) legs.push({ breadboard, row: legRow, column });
    }
    const placed = { id: button.id, name: button.name, label: button.label, printed: pin.printed, gpio: button.pin, breadboard, row, legs };
    buttons.push(placed);
    wires.push({ kind: "pin", button: button.id, from: besidePin(pin), to: { breadboard, row, column: BUTTON.pinColumn } });
    const groundRow = row + BUTTON.legRows;
    wires.push({ kind: "ground", button: button.id, from: { breadboard, row: groundRow, column: BUTTON.groundColumn }, to: { breadboard, row: groundRow, rail: "left-ground" } });
  }

  const ground = feather.pins.find((p) => p.signal === "GND");
  if (ground) {
    const hole = besidePin(ground);
    wires.push({ kind: "board-ground", from: hole, to: { breadboard: hole.breadboard, row: hole.row, rail: side(hole.column) === "left" ? "left-ground" : "right-ground" } });
  } else {
    errors.push("the board has no GND pin");
  }
  wires.push({ kind: "link", from: { breadboard: FEATHER.breadboard, row: LINK_ROW, rail: "left-ground" }, to: { breadboard: 1 - FEATHER.breadboard, row: LINK_ROW, rail: "left-ground" } });

  return { feather, buttons, wires, errors };
}

// ---- Checks ----

const x = (hole) => (hole.rail ? RAILS[hole.rail] : COLUMNS[hole.column]);
const holeName = (hole) => (hole.rail ? `${name(hole.breadboard)}, ${hole.rail} rail at row ${hole.row}` : `${name(hole.breadboard)}, row ${hole.row}, ${hole.column}`);
// Holes joined inside the breadboard share a node: one side of one row, or one rail.
const node = (hole) => (hole.rail ? `${hole.breadboard}:${hole.rail}` : `${hole.breadboard}:${hole.row}:${side(hole.column)}`);

export function wireLengthMm(wire) {
  const dx = (wire.to.breadboard - wire.from.breadboard) * BREADBOARD.widthMm + (x(wire.to) - x(wire.from)) * PITCH;
  const dy = (wire.to.row - wire.from.row) * PITCH;
  return Math.hypot(dx, dy);
}

function bodies(layout) {
  const half = BUTTON.sizeMm / 2 / PITCH;
  const centreX = (COLUMNS[BUTTON.legColumns[0]] + COLUMNS[BUTTON.legColumns[1]]) / 2;
  const out = layout.buttons.map((b) => {
    const centreY = b.row + BUTTON.legRows / 2;
    return { name: b.name, breadboard: b.breadboard, left: centreX - half, right: centreX + half, top: centreY - half, bottom: centreY + half };
  });
  const f = layout.feather;
  out.push({ name: "the board", breadboard: f.breadboard, left: f.left, right: f.right, top: f.top, bottom: f.bottom });
  return out;
}

// Joins inside a button for one way round: legs across the gap joined ("across"), or legs
// along the rows joined ("along"). Pressing joins the other pair.
function buttonJoins(button, way, pressed) {
  const [top, bottom] = [button.row, button.row + BUTTON.legRows];
  const at = (row, s) => `${button.breadboard}:${row}:${s}`;
  const across = [[at(top, "left"), at(top, "right")], [at(bottom, "left"), at(bottom, "right")]];
  const along = [[at(top, "left"), at(bottom, "left")], [at(top, "right"), at(bottom, "right")]];
  const fixed = way === "across" ? across : along;
  return pressed ? [...fixed, ...(way === "across" ? along : across)] : fixed;
}

function signalsByNet(layout, joins) {
  const parent = new Map();
  const find = (k) => {
    while (parent.has(k) && parent.get(k) !== k) k = parent.get(k);
    return k;
  };
  const join = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const wire of layout.wires) join(node(wire.from), node(wire.to));
  for (const [a, b] of joins) join(a, b);
  const nets = new Map();
  for (const pin of layout.feather.pins) {
    if (!pin.hole.column) continue;
    const root = find(node(pin.hole));
    if (!nets.has(root)) nets.set(root, new Set());
    nets.get(root).add(pin.signal);
  }
  return { find, nets };
}

export function checkBreadboard(layout, keymap) {
  const errors = [...layout.errors];
  const f = layout.feather;

  // Every hole is real, used once, and not under the board.
  const used = new Map();
  const use = (hole, what) => {
    if (hole.row < 1 || hole.row > BREADBOARD.rows || !Number.isInteger(hole.row)) errors.push(`${what}: ${holeName(hole)} is not a row on the breadboard`);
    const key = hole.rail ? `${node(hole)}:${hole.row}` : `${hole.breadboard}:${hole.row}:${hole.column}`;
    if (used.has(key)) errors.push(`${what} and ${used.get(key)} both use ${holeName(hole)}`);
    else used.set(key, what);
    const under = hole.breadboard === f.breadboard && !hole.rail && hole.row > f.top && hole.row < f.bottom && x(hole) > f.left && x(hole) < f.right;
    if (under && !what.startsWith("board pin")) errors.push(`${what}: ${holeName(hole)} is under the board`);
  };
  for (const pin of f.pins) use(pin.hole, `board pin ${pin.printed}`);
  for (const b of layout.buttons) for (const leg of b.legs) use(leg, `${b.name} button`);
  for (const wire of layout.wires) {
    const what = wire.button ? `${layout.buttons.find((b) => b.id === wire.button).name} ${wire.kind} wire` : `${wire.kind} wire`;
    use(wire.from, what);
    use(wire.to, what);
    const length = wireLengthMm(wire);
    if (length > MAX_WIRE_MM) errors.push(`${what} spans ${length.toFixed(0)} mm, more than ${MAX_WIRE_MM} mm`);
  }

  // Nothing overlaps: the buttons and the board, with room between them.
  const parts = bodies(layout);
  const gap = GAP_MM / PITCH;
  for (let i = 0; i < parts.length; i++) {
    for (let k = i + 1; k < parts.length; k++) {
      const a = parts[i];
      const b = parts[k];
      if (a.breadboard !== b.breadboard) continue;
      const apart = a.right + gap <= b.left || b.right + gap <= a.left || a.bottom + gap <= b.top || b.bottom + gap <= a.top;
      if (!apart) errors.push(`${a.name} and ${b.name} overlap on ${name(a.breadboard)}`);
    }
    if (parts[i].top < 0 || parts[i].bottom > BREADBOARD.rows + 1) errors.push(`${parts[i].name} hangs off the end of ${name(parts[i].breadboard)}`);
  }

  // Each button is on the pin keymap.json gives it.
  for (const button of keymap.buttons) {
    const placed = layout.buttons.find((b) => b.id === button.id);
    if (!placed) {
      errors.push(`${button.name} is not on the breadboard`);
      continue;
    }
    const pin = f.pins.find((p) => p.signal === button.label);
    if (pin && pin.gpio !== button.pin) errors.push(`${button.name}: ${button.label} is GPIO ${pin.gpio}, but keymap.json says GPIO ${button.pin}`);
  }

  // The circuit, with every button turned each way round: released, no two pins are
  // joined; pressed, a button joins its own pin to GND and nothing else.
  for (const way of ["across", "along"]) {
    const released = layout.buttons.flatMap((b) => buttonJoins(b, way, false));
    for (const signals of signalsByNet(layout, released).nets.values()) {
      if (signals.size > 1) errors.push(`with the buttons turned ${way} the gap and none pressed, ${[...signals].join(" and ")} are joined`);
    }
    for (const b of layout.buttons) {
      const { find, nets } = signalsByNet(layout, [...released, ...buttonJoins(b, way, true)]);
      const pin = f.pins.find((p) => p.signal === b.label);
      const signals = pin?.hole.column ? [...(nets.get(find(node(pin.hole))) ?? [])].sort() : [];
      const expected = [b.label, "GND"].sort();
      if (signals.join() !== expected.join()) errors.push(`with the buttons turned ${way} the gap, pressing ${b.name} joins ${signals.join(" and ") || "nothing"} instead of ${b.label} and GND`);
    }
  }
  return errors;
}

// ---- The drawing ----

const U = 14; // px per pitch
const MARGIN = 30;
const TOP = 60;
const BOARD_PX = (BREADBOARD.widthMm / PITCH) * U;
const SPACE_PX = 10; // drawn between the breadboards, which touch in real life
const WIRE_COLOURS = ["#2563eb", "#16a34a", "#0d9488", "#ea580c", "#7c3aed", "#0891b2", "#65a30d", "#b45309", "#475569"];
const GROUND_COLOUR = "#1f2328";

const r1 = (n) => Math.round(n * 10) / 10;
const px = (breadboard, column) => r1(MARGIN + breadboard * (BOARD_PX + SPACE_PX) + (column - EDGE_LEFT) * U);
const py = (row) => r1(TOP + row * U);
const at = (hole) => [px(hole.breadboard, x(hole)), py(hole.row)];
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function drawBreadboard(index) {
  const out = [];
  const left = px(index, EDGE_LEFT);
  const top = py(-1.2);
  const bottom = py(BREADBOARD.rows + 2.2);
  out.push(`<rect x="${left}" y="${top}" width="${r1(BOARD_PX)}" height="${r1(bottom - top)}" rx="6" fill="#f1f5f9" stroke="#cbd5e1"/>`);
  out.push(`<text x="${r1(left + BOARD_PX / 2)}" y="${r1(top - 10)}" class="title">${name(index)}</text>`);
  const block = (from, to) => `<rect x="${r1(px(index, from) - U / 2)}" y="${r1(py(1) - U / 2)}" width="${(to - from + 1) * U}" height="${BREADBOARD.rows * U}" fill="url(#holes-${index})"/>`;
  out.push(block(COLUMNS.a, COLUMNS.e), block(COLUMNS.f, COLUMNS.j));
  for (const [rail, column] of Object.entries(RAILS)) {
    out.push(block(column, column));
    const ground = rail.endsWith("ground");
    const lineX = r1(px(index, column) + (rail.startsWith("left") === ground ? -U / 2 : U / 2));
    out.push(`<line x1="${lineX}" y1="${py(0.4)}" x2="${lineX}" y2="${py(BREADBOARD.rows + 0.6)}" stroke="${ground ? "#2563eb" : "#dc2626"}" stroke-width="1.5"/>`);
    out.push(`<text x="${r1(px(index, column))}" y="${r1(py(0) + 3)}" class="rail">${ground ? "-" : "+"}</text>`);
  }
  for (const [letter, column] of Object.entries(COLUMNS)) {
    for (const row of [-0.1, BREADBOARD.rows + 1.3]) out.push(`<text x="${px(index, column)}" y="${r1(py(row) + 3)}" class="label">${letter}</text>`);
  }
  return out;
}

// Drawn last, outlined, so wires passing beside them do not hide them.
function drawRowNumbers(index) {
  const out = [];
  for (let row = 1; row <= BREADBOARD.rows; row++) {
    if (row !== 1 && row % 5 !== 0) continue;
    for (const column of [-1.6, 12.6]) out.push(`<text x="${px(index, column)}" y="${r1(py(row) + 3)}" class="label row">${row}</text>`);
  }
  return out;
}

function drawFeather(f) {
  const out = [];
  const left = px(f.breadboard, f.left);
  const right = px(f.breadboard, f.right);
  out.push(`<rect x="${left}" y="${py(f.top)}" width="${r1(right - left)}" height="${r1(py(f.bottom) - py(f.top))}" rx="${U}" fill="#1e3a5f" stroke="#0f172a"/>`);
  out.push(`<text x="${r1((left + right) / 2)}" y="${r1(py(f.top) + 14)}" class="board-small">USB-C</text>`);
  const midY = r1((py(f.top) + py(f.bottom)) / 2);
  out.push(`<text x="${r1((left + right) / 2)}" y="${midY}" transform="rotate(-90 ${r1((left + right) / 2)} ${midY})" class="board-name">Feather ESP32-S3</text>`);
  for (const pin of f.pins) {
    const [cx, cy] = at(pin.hole);
    out.push(`<rect x="${r1(cx - 4)}" y="${r1(cy - 4)}" width="8" height="8" rx="1" fill="#c8a951"/>`);
    const leftSide = side(pin.hole.column) === "left";
    out.push(`<text x="${r1(cx + (leftSide ? 8 : -8))}" y="${r1(cy + 3)}" class="pin" text-anchor="${leftSide ? "start" : "end"}">${esc(pin.printed)}</text>`);
  }
  return out;
}

function drawButton(b) {
  const half = (BUTTON.sizeMm / 2 / PITCH) * U;
  const cx = r1((px(b.breadboard, COLUMNS[BUTTON.legColumns[0]]) + px(b.breadboard, COLUMNS[BUTTON.legColumns[1]])) / 2);
  const cy = py(b.row + BUTTON.legRows / 2);
  const out = [`<rect x="${r1(cx - half)}" y="${r1(cy - half)}" width="${r1(half * 2)}" height="${r1(half * 2)}" rx="3" fill="#374151"/>`];
  out.push(`<circle cx="${cx}" cy="${cy}" r="${r1(U * 1.3)}" fill="#1f2937" stroke="#9ca3af"/>`);
  for (const leg of b.legs) {
    const [lx, ly] = at(leg);
    out.push(`<rect x="${r1(lx - 3)}" y="${r1(ly - 3)}" width="6" height="6" fill="#9ca3af"/>`);
  }
  out.push(`<text x="${cx}" y="${r1(cy + half - 6)}" class="button">${esc(b.name)}</text>`);
  return out;
}

function drawWire(wire, colour, bow) {
  const [ax, ay] = at(wire.from);
  const [bx, by] = at(wire.to);
  let d;
  if (wire.kind === "pin" && wire.from.breadboard === wire.to.breadboard) {
    d = `M${ax} ${ay}C${r1(ax + bow)} ${ay} ${r1(bx + bow)} ${by} ${bx} ${by}`;
  } else if (wire.kind === "pin" || wire.kind === "link") {
    const pull = r1((bx - ax) * 0.45);
    const sag = wire.kind === "link" ? U : 0;
    d = `M${ax} ${ay}C${r1(ax + pull)} ${r1(ay + sag)} ${r1(bx - pull)} ${r1(by + sag)} ${bx} ${by}`;
  } else {
    d = `M${ax} ${ay}L${bx} ${by}`;
  }
  return [
    `<path d="${d}" fill="none" stroke="${colour}" stroke-width="3" stroke-linecap="round"/>`,
    `<circle cx="${ax}" cy="${ay}" r="3.2" fill="${colour}" stroke="#ffffff"/>`,
    `<circle cx="${bx}" cy="${by}" r="3.2" fill="${colour}" stroke="#ffffff"/>`,
  ];
}

export function breadboardSvg(layout) {
  const width = r1(MARGIN * 2 + BOARD_PX * 2 + SPACE_PX);
  const legendY = py(BREADBOARD.rows + 2.2) + 26;
  const height = r1(legendY + 26);
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">`,
    `<title id="title">quickCast remote on two breadboards</title>`,
    `<desc id="desc">Generated from config/keymap.json by tools/hardware.mjs. The board sits on breadboard 2. Each of the 15 buttons crosses the middle gap of a breadboard, with a coloured wire to its pin on the board and a black wire to the ground rail.</desc>`,
    "<defs>",
  ];
  for (const index of [0, 1]) {
    out.push(`<pattern id="holes-${index}" x="${r1(px(index, 0) - U / 2)}" y="${r1(py(1) - U / 2)}" width="${U}" height="${U}" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="4" height="4" rx="1" fill="#94a3b8"/></pattern>`);
  }
  out.push("</defs>");
  out.push("<style>text{font-family:'Segoe UI',Helvetica,Arial,sans-serif;fill:#1f2328}.title{font-size:14px;font-weight:600;text-anchor:middle}.label{font-size:8px;fill:#64748b;text-anchor:middle}.row{stroke:#f1f5f9;stroke-width:3px;paint-order:stroke}.rail{font-size:10px;font-weight:600;fill:#475569;text-anchor:middle}.pin{font-size:8px;fill:#f0f2f3}.board-name{font-size:12px;fill:#f0f2f3;text-anchor:middle}.board-small{font-size:8px;fill:#f0f2f3;text-anchor:middle}.button{font-size:9px;fill:#f0f2f3;text-anchor:middle}.legend{font-size:11px}</style>");
  out.push(`<rect width="${width}" height="${height}" fill="#ffffff"/>`);
  for (const index of [0, 1]) out.push(...drawBreadboard(index));
  out.push(...drawFeather(layout.feather));
  for (const b of layout.buttons) out.push(...drawButton(b));
  let colour = 0;
  let bow = 0;
  for (const wire of layout.wires) {
    if (wire.kind !== "pin") {
      out.push(...drawWire(wire, GROUND_COLOUR, 0));
      continue;
    }
    const sameBoard = wire.from.breadboard === wire.to.breadboard;
    out.push(...drawWire(wire, WIRE_COLOURS[colour++ % WIRE_COLOURS.length], sameBoard ? (1.4 + 0.5 * bow++) * U : 0));
  }
  for (const index of [0, 1]) out.push(...drawRowNumbers(index));
  out.push(`<text x="${MARGIN}" y="${legendY}" class="legend">Coloured wires join each button to its pin. Black wires are ground (GND). Pin names are as printed on the board.</text>`);
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}

// ---- Generated parts of hardware/breadboard.md ----

const inOrder = (layout) => [...layout.buttons].sort((a, b) => a.breadboard - b.breadboard || a.row - b.row);
const rowsText = (b) => `rows ${b.row} and ${b.row + BUTTON.legRows}`;
const holeText = (hole, breadboard) => `${hole.breadboard === breadboard ? "" : `${name(hole.breadboard)}, `}row ${hole.row}, \`${hole.column}\``;

export function placementTable(layout) {
  const f = layout.feather;
  const pinRows = (header) => {
    const rows = f.pins.filter((p) => p.header === header).map((p) => p.hole.row);
    return `${Math.min(...rows)} to ${Math.max(...rows)}`;
  };
  const column = (header) => f.pins.find((p) => p.header === header).hole.column;
  const lines = [
    "| Part | Where | Holes |",
    "| --- | --- | --- |",
    `| The board, USB-C end towards row 1 | ${name(f.breadboard)} | 16-pin row in \`${column("long")}\`, rows ${pinRows("long")}. 12-pin row in \`${column("short")}\`, rows ${pinRows("short")} |`,
  ];
  for (const b of inOrder(layout)) {
    lines.push(`| ${b.name} button | ${name(b.breadboard)}, ${rowsText(b)} | \`${BUTTON.legColumns[0]}\` and \`${BUTTON.legColumns[1]}\`, across the middle gap |`);
  }
  return lines.join("\n");
}

export function wireTable(layout) {
  const lines = [
    "| Button | Pin printed on the board | Pin wire: from | Pin wire: to | Ground wire: from | Ground wire: to |",
    "| --- | --- | --- | --- | --- | --- |",
  ];
  for (const b of inOrder(layout)) {
    const pin = layout.wires.find((w) => w.button === b.id && w.kind === "pin");
    const ground = layout.wires.find((w) => w.button === b.id && w.kind === "ground");
    const from = `${name(pin.from.breadboard)}, row ${pin.from.row}, \`${pin.from.column}\``;
    lines.push(`| ${b.name} | \`${b.printed}\` | ${from} | ${holeText(pin.to, -1)} | ${holeText(ground.from, -1)} | Ground rail beside it |`);
  }
  for (const wire of layout.wires) {
    if (wire.kind === "board-ground") {
      lines.push(`| The board's ground | \`GND\` | ${holeText(wire.from, -1)} | Ground rail beside it | | |`);
    } else if (wire.kind === "link") {
      lines.push(`| Join the ground rails | | ${name(wire.from.breadboard)}, ground rail at row ${wire.from.row} | ${name(wire.to.breadboard)}, ground rail at row ${wire.to.row} | | |`);
    }
  }
  return lines.join("\n");
}

export const BREADBOARD_GENERATED = {
  "breadboard-placement": (keymap, board) => placementTable(breadboardLayout(keymap, board)),
  "breadboard-wires": (keymap, board) => wireTable(breadboardLayout(keymap, board)),
};
