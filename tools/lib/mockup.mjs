// The breadboard mockup: the real parts drawn in place on two breadboards, one picture
// for each board that has a layout. The art is in hardware/mockup/art. Where each part
// goes comes from breadboardLayout(), the same layout the breadboard guides' tables are
// made from, so a picture cannot disagree with its guide. The art's breadboard is not
// drawn to scale, so every position is looked up from the art's own holes.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.mjs";
import { HARDWARE_DIR } from "./hardware.mjs";
import { COLUMNS, GROUND_COLOUR, WIRE_COLOURS } from "./breadboard.mjs";

export const ART_DIR = join(HARDWARE_DIR, "mockup", "art");
export const MOCKUP_DIR = join(ROOT, "docs", "assets", "mockup");

const MM_PER_HOLE = 2.54;
const HOLE = 2.15; // the side of one hole in the breadboard art
export const HALF_HOLE = HOLE / 2;
export const MAX_STRETCH = 1.15; // how much more a board's art may be scaled one way than the other

// What the generator is told about each board's art: which way its USB end points as
// drawn, the radius of the circles that are its pins, and where its USB socket is across
// the board. The pins themselves are read from the art.
const BOARD_ART = {
  "feather-esp32-s3.json": {
    art: "feather-esp32-s3.svg",
    picture: "feather-esp32-s3.svg",
    usb: "left",
    pinRadius: 1.75,
    socket: { centre: 42.15, width: 31.1 },
    // This art has no pin names, so each is drawn beside its hole, outlined in the
    // board's colour.
    names: "#6c6c6c",
  },
  "esp32-devkit-v1.json": {
    art: "esp32-dev-board.svg",
    picture: "esp32-dev-board.svg",
    usb: "down",
    pinRadius: 2.32,
    socket: { centre: 37.25, width: 20.9 },
    // The export with this fingerprint prints D26 where D25 belongs: the eighth name from
    // the USB end on the VIN row. A patch in the board's colour covers that one name. An
    // export with another fingerprint gets no patch.
    patch: { art: "c0b4a72b5ed93873", box: [6.3, 72.4, 3.7, 6.1], fill: "#0e0e0e", text: "D25", at: [9.5, 78], length: 5.1, size: 3.8 },
  },
};
// The plug's art points left: where its metal tip ends and its cord starts, and the
// tip's middle and width.
const PLUG = { tip: 20.5, cord: 88, centre: 18.08, tipWidth: 18.5 };
const BUTTON_EDGE = 0.5; // half the line around the button's body

const MARGIN = 12;
const SPACE = 4; // drawn between the breadboards, which touch in real life
const NAME_ROOM = 16; // the least room above the breadboards, for their names
const WORDS_ROOM = 20; // below the breadboards, for one line of words

const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const r4 = (n) => Math.round(n * 10000) / 10000;
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const num = (tag, name) => Number(attr(tag, name) ?? 0);
const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const viewBox = (svg) => attr(svg.match(/<svg\b[^>]*>/)[0], "viewBox").split(/[\s,]+/).map(Number);
const fingerprint = (text) => createHash("sha256").update(text).digest("hex").slice(0, 16);

export const mockupPath = (profile) => join(MOCKUP_DIR, BOARD_ART[profile.file].picture);

export function loadArt(profile) {
  const read = (file) => readFileSync(join(ART_DIR, file), "utf8").replace(/\r\n/g, "\n");
  return { breadboard: read("breadboard.svg"), button: read("button.svg"), plug: read("usb-c.svg"), board: read(BOARD_ART[profile.file].art) };
}

// ---- Reading the art ----

// The breadboard art's holes: a centre for each column and row, and for each rail the
// centre of the rail hole level with a row. The ground rail of a side is the rail column
// nearest the line the art marks -, and the other one is its power rail.
export function readHoles(svg) {
  const byX = new Map();
  for (const [tag] of svg.matchAll(/<rect\b[^>]*>/g)) {
    if (num(tag, "width") !== HOLE || num(tag, "height") !== HOLE) continue;
    const x = r3(num(tag, "x") + HALF_HOLE);
    if (!byX.has(x)) byX.set(x, []);
    byX.get(x).push(r3(num(tag, "y") + HALF_HOLE));
  }
  const xs = [...byX.keys()].sort((a, b) => a - b);
  for (const ys of byX.values()) ys.sort((a, b) => a - b);
  const counts = xs.map((x) => byX.get(x).length);
  if (counts.join() !== [50, 50, ...Array(10).fill(63), 50, 50].join()) {
    const total = counts.reduce((sum, n) => sum + n, 0);
    return { errors: [`the breadboard art has ${total} holes in columns of ${counts.join(", ") || "none"}, not 10 columns of 63 with 2 rail columns of 50 on each side`] };
  }
  const columns = {};
  Object.keys(COLUMNS).forEach((letter, index) => {
    columns[letter] = byX.get(xs[index + 2]).map((y) => [xs[index + 2], y]);
  });
  const [, , width, height] = viewBox(svg);
  const rows = columns.a.map(([, y]) => y);
  const pitch = { x: (columns.e[0][0] - columns.a[0][0]) / 4, y: (rows.at(-1) - rows[0]) / (rows.length - 1) };

  const errors = [];
  const marks = [...svg.matchAll(/<line\b[^>]*\sid="Negative_Column[^"]*"[^>]*>/g)].map(([tag]) => num(tag, "x1"));
  const rails = {};
  for (const [side, pair] of [["left", xs.slice(0, 2)], ["right", xs.slice(-2)]]) {
    const mine = marks.filter((x) => (x < width / 2) === (side === "left"));
    if (mine.length !== 1) {
      errors.push(`the breadboard art does not mark one - rail on its ${side} side`);
      continue;
    }
    const ground = pair.reduce((best, x) => (Math.abs(x - mine[0]) < Math.abs(best - mine[0]) ? x : best));
    for (const x of pair) {
      const rail = (rails[`${side}-${x === ground ? "ground" : "power"}`] = {});
      for (const y of byX.get(x)) {
        const row = rows.reduce((best, rowY, index) => (Math.abs(rowY - y) < Math.abs(rows[best] - y) ? index : best), 0);
        rail[row + 1] = [x, y];
      }
    }
  }
  return { errors, columns, rails, width, height, pitch };
}

// Pin centres in a board's art: its circles of the pin radius, and the paths that draw
// the same circle with four curves.
function artPins(svg, radius) {
  const found = new Map();
  const add = (x, y) => found.set(`${x.toFixed(1)},${y.toFixed(1)}`, [x, y]);
  for (const [tag] of svg.matchAll(/<circle\b[^>]*>/g)) {
    if (num(tag, "r") === radius) add(num(tag, "cx"), num(tag, "cy"));
  }
  for (const m of svg.matchAll(/<path\b[^>]*\sd="M([\d.]+),([\d.]+)c0-([\d.]+)/g)) {
    if (Math.abs(Number(m[3]) - radius * 0.5523) < 0.03) add(Number(m[1]) - radius, Number(m[2]));
  }
  return [...found.values()];
}

// The button art: its square body, the largest rectangle, and the two heights its legs
// are drawn at.
function readButton(svg) {
  const rects = [...svg.matchAll(/<rect\b[^>]*>/g)].map(([tag]) => ({ x: num(tag, "x"), y: num(tag, "y"), w: num(tag, "width"), h: num(tag, "height") }));
  const body = rects.reduce((big, r) => (r.w * r.h > big.w * big.h ? r : big), { x: 0, y: 0, w: 0, h: 0 });
  const legs = [...new Set(rects.filter((r) => r !== body).map((r) => r3(r.y + r.h / 2)))].sort((a, b) => a - b);
  const [, , width, height] = viewBox(svg);
  return { body, legs, width, height };
}

// ---- Where everything goes ----

// A board's art turned so its USB end points up: [a, b, c, d] of a matrix.
const TURN = { up: [1, 0, 0, 1], left: [0, 1, -1, 0], down: [-1, 0, 0, -1], right: [0, -1, 1, 0] };

// Turns the board's art USB end up, then scales it along and across separately so the
// first and last pin of its left row, and the first pin of its right row, land on their
// holes. spot() gives the place of a hole of the layout.
function fitBoard(layout, spec, svg, spot) {
  const [a, b, c, d] = TURN[spec.usb];
  const turn = ([x, y]) => [a * x + c * y, b * x + d * y];
  const drawn = artPins(svg, spec.pinRadius).map(turn).sort((p, q) => p[0] - q[0]);
  const middle = drawn.length ? (drawn[0][0] + drawn.at(-1)[0]) / 2 : 0;
  const rows = [drawn.filter((p) => p[0] < middle), drawn.filter((p) => p[0] >= middle)].map((row) => row.sort((p, q) => p[1] - q[1]));
  const columns = [...new Set(layout.board.pins.map((p) => p.hole.column).filter(Boolean))].sort((p, q) => COLUMNS[p] - COLUMNS[q]);
  const pins = columns.map((column) => layout.board.pins.filter((p) => p.hole.column === column).sort((p, q) => p.hole.row - q.hole.row));
  if (pins.length !== 2 || rows.some((row, index) => row.length !== pins[index].length)) {
    return { errors: [`the board's art has pin rows of ${rows.map((row) => row.length).join(" and ")}, and the board has ${pins.map((row) => row.length).join(" and ")}`] };
  }
  const first = [spot(pins[0][0].hole), spot(pins[1][0].hole)];
  const last = spot(pins[0].at(-1).hole);
  const across = (first[1][0] - first[0][0]) / (rows[1][0][0] - rows[0][0][0]);
  const along = (last[1] - first[0][1]) / (rows[0].at(-1)[1] - rows[0][0][1]);
  const e = first[0][0] - across * rows[0][0][0];
  const f = first[0][1] - along * rows[0][0][1];
  const place = (point) => {
    const [x, y] = turn(point);
    return [r2(across * x + e), r2(along * y + f)];
  };
  const errors = [];
  const stretch = Math.max(along, across) / Math.min(along, across);
  if (!(stretch <= MAX_STRETCH)) errors.push(`the board's art must be scaled ${((stretch - 1) * 100).toFixed(0)}% more one way than the other to fit its holes, more than ${Math.round((MAX_STRETCH - 1) * 100)}%`);

  const [, , width, height] = viewBox(svg);
  const corners = [place([0, 0]), place([width, height])];
  const sideways = spec.usb === "left" || spec.usb === "right";
  return {
    errors,
    width,
    height,
    matrix: [across * a, along * b, across * c, along * d, e, f].map(r4),
    scale: { along: r4(along), across: r4(across) },
    box: { left: Math.min(corners[0][0], corners[1][0]), right: Math.max(corners[0][0], corners[1][0]), top: Math.min(corners[0][1], corners[1][1]), bottom: Math.max(corners[0][1], corners[1][1]) },
    pins: pins.flatMap((row, index) => row.map((pin, k) => ({ printed: pin.printed, side: index === 0 ? "left" : "right", at: [r2(across * rows[index][k][0] + e), r2(along * rows[index][k][1] + f)], hole: spot(pin.hole) }))),
    socket: { x: place(sideways ? [0, spec.socket.centre] : [spec.socket.centre, 0])[0], width: spec.socket.width * across },
  };
}

// The plug, turned to point down into the socket at the board's USB end, with a little of
// its metal tip showing. Its cord runs up and off the top of the picture.
function fitPlug(board) {
  const scale = (0.75 * board.socket.width) / PLUG.tipWidth;
  const e = board.socket.x - scale * PLUG.centre;
  const f = board.box.top - 1.5 + scale * PLUG.tip;
  return { scale, matrix: [0, -scale, scale, 0, e, f].map(r4), cordStart: f - scale * PLUG.cord };
}

const empty = (errors) => ({ errors, holes: new Set(), groundHoles: new Set(), buttons: [], wires: [] });

// Everything a picture holds, as places on the picture: the board, the plug, the buttons
// and the wires. checkMockup() checks it and mockupSvg() draws it.
export function mockupScene(layout, art) {
  const spec = BOARD_ART[layout.profile.file];
  const holes = readHoles(art.breadboard);
  if (holes.errors.length) return empty(holes.errors);
  const errors = [];
  const leftOf = (breadboard) => MARGIN + breadboard * (holes.width + SPACE);
  const spotAt = (top) => (hole) => [r2(leftOf(hole.breadboard) + holes.columns[hole.column][hole.row - 1][0]), r2(top + holes.columns[hole.column][hole.row - 1][1])];

  // The room above the breadboards holds the plug and about a third of its cord.
  const trial = fitBoard(layout, spec, art.board, spotAt(0));
  if (!trial.matrix) return empty(trial.errors);
  const trialPlug = fitPlug(trial);
  const top = Math.max(NAME_ROOM, Math.ceil(-trialPlug.cordStart + ((viewBox(art.plug)[2] - PLUG.cord) * trialPlug.scale) / 3));
  const spot = spotAt(top);
  const board = fitBoard(layout, spec, art.board, spot);
  errors.push(...board.errors);
  const plug = fitPlug(board);
  if (spec.patch?.art === fingerprint(art.board)) board.patch = spec.patch;
  if (spec.names) board.names = spec.names;

  const shape = layout.profile.button;
  const drawn = readButton(art.button);
  if (!drawn.body.w || drawn.legs.length !== 2) return empty(["the button art is not a square body with two rows of legs"]);
  const buttonScale = ((shape.sizeMm / MM_PER_HOLE) * holes.pitch.y) / drawn.body.w;
  const half = buttonScale * (drawn.body.w / 2 + BUTTON_EDGE);
  const buttons = layout.buttons.map((b) => {
    const legs = b.legs.map(spot);
    const x = legs.reduce((sum, leg) => sum + leg[0], 0) / legs.length;
    const y = legs.reduce((sum, leg) => sum + leg[1], 0) / legs.length;
    const reach = ((drawn.legs[1] - drawn.legs[0]) / 2) * buttonScale;
    const wanted = (Math.max(...legs.map((leg) => leg[1])) - Math.min(...legs.map((leg) => leg[1]))) / 2;
    // Legs drawn more than half a hole from their rows are left out: the art is cut to
    // its body and a small metal tab is drawn at each leg hole.
    return { name: b.name, x: r2(x), y: r2(y), legs, clipped: Math.abs(reach - wanted) > HALF_HOLE, box: { left: r2(x - half), right: r2(x + half), top: r2(y - half), bottom: r2(y + half) } };
  });

  // A wire to a ground rail ends in the rail hole nearest its row that no other wire
  // uses. Wires level with a rail hole choose first.
  const railEnds = [];
  layout.wires.forEach((wire, index) => {
    for (const end of ["from", "to"]) if (wire[end].rail) railEnds.push({ index, end, hole: wire[end] });
  });
  const railRows = (entry) => Object.keys(holes.rails[entry.hole.rail] ?? {}).map(Number);
  const gap = (entry) => Math.min(...railRows(entry).map((row) => Math.abs(row - entry.hole.row)));
  railEnds.sort((p, q) => gap(p) - gap(q) || p.index - q.index);
  const taken = new Set();
  const railSpot = new Map();
  for (const entry of railEnds) {
    const free = railRows(entry).filter((row) => !taken.has(`${entry.hole.breadboard}:${entry.hole.rail}:${row}`));
    if (!free.length) {
      errors.push(`no hole is left in the ${entry.hole.rail} rail of breadboard ${entry.hole.breadboard + 1} for a wire at row ${entry.hole.row}`);
      continue;
    }
    const row = free.reduce((best, candidate) => (Math.abs(candidate - entry.hole.row) < Math.abs(best - entry.hole.row) ? candidate : best));
    taken.add(`${entry.hole.breadboard}:${entry.hole.rail}:${row}`);
    const [x, y] = holes.rails[entry.hole.rail][row];
    railSpot.set(`${entry.index}:${entry.end}`, [r2(leftOf(entry.hole.breadboard) + x), r2(top + y)]);
  }

  const wires = [];
  let colour = 0;
  let bows = 0;
  layout.wires.forEach((wire, index) => {
    const ends = ["from", "to"].map((end) => (wire[end].rail ? railSpot.get(`${index}:${end}`) : spot(wire[end])));
    if (ends.includes(undefined)) return;
    const [[ax, ay], [bx, by]] = ends;
    const owner = layout.buttons.find((b) => b.id === wire.button);
    let d = `M${ax} ${ay}L${bx} ${by}`;
    if (wire.kind === "pin" && wire.from.breadboard === wire.to.breadboard) {
      const bow = r2((1.4 + 0.5 * bows++) * holes.pitch.x);
      d = `M${ax} ${ay}C${r2(ax + bow)} ${ay} ${r2(bx + bow)} ${by} ${bx} ${by}`;
    } else if (wire.kind === "pin" || wire.kind === "link") {
      const pull = r2((bx - ax) * 0.45);
      const sag = wire.kind === "link" ? r2(holes.pitch.y * 1.5) : 0;
      d = `M${ax} ${ay}C${r2(ax + pull)} ${r2(ay + sag)} ${r2(bx - pull)} ${r2(by + sag)} ${bx} ${by}`;
    }
    wires.push({
      name: owner ? `${owner.name} ${wire.kind} wire` : `${wire.kind} wire`,
      colour: wire.kind === "pin" ? WIRE_COLOURS[colour++ % WIRE_COLOURS.length] : GROUND_COLOUR,
      from: ends[0],
      to: ends[1],
      rails: ["from", "to"].filter((end) => wire[end].rail),
      beside: wire.kind === "pin" || wire.kind === "board-ground",
      d,
    });
  });

  const everyHole = new Set();
  const groundHoles = new Set();
  for (const breadboard of [0, 1]) {
    for (const column of Object.values(holes.columns)) for (const [x, y] of column) everyHole.add(`${r2(leftOf(breadboard) + x)},${r2(top + y)}`);
    for (const [name, rail] of Object.entries(holes.rails)) {
      for (const [x, y] of Object.values(rail)) {
        everyHole.add(`${r2(leftOf(breadboard) + x)},${r2(top + y)}`);
        if (name.endsWith("ground")) groundHoles.add(`${r2(leftOf(breadboard) + x)},${r2(top + y)}`);
      }
    }
  }

  const { name, usb, title, sources } = layout.profile;
  return {
    errors,
    title: `${title}, as the parts look`,
    desc: `Generated from ${sources} and the art in hardware/mockup/art by tools/hardware.mjs. Two breadboards side by side. The ${name} sits on breadboard 2 with a ${usb} plug in its socket. Each of the ${buttons.length} buttons crosses the middle gap of a breadboard, with a coloured wire to its pin on the board and a black wire to the ground rail.`,
    width: r2(MARGIN * 2 + holes.width * 2 + SPACE),
    height: r2(top + holes.height + WORDS_ROOM),
    top,
    breadboards: [0, 1].map((index) => ({ x: r2(leftOf(index)), y: top, width: holes.width, height: holes.height })),
    holes: everyHole,
    groundHoles,
    board,
    plug,
    button: { scale: r4(buttonScale), body: drawn.body, width: drawn.width, height: drawn.height },
    buttons,
    wires,
  };
}

// ---- Checks ----

const overlap = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export function checkMockup(scene) {
  const errors = [...scene.errors];
  if (!scene.board) return errors;
  const { board } = scene;
  for (const pin of board.pins) {
    const miss = Math.hypot(pin.at[0] - pin.hole[0], pin.at[1] - pin.hole[1]);
    if (!(miss <= HALF_HOLE)) errors.push(`board pin ${pin.printed} is drawn ${miss.toFixed(2)} from its hole, more than half a hole (${HALF_HOLE})`);
  }

  // Every wire end is on a hole of its own, and a rail end is in a rail the art marks -.
  const used = new Map();
  const under = { left: board.box.left - HALF_HOLE, right: board.box.right + HALF_HOLE, top: board.box.top - HALF_HOLE, bottom: board.box.bottom + HALF_HOLE };
  for (const wire of scene.wires) {
    for (const [end, point] of [["starts", wire.from], ["ends", wire.to]]) {
      const key = point.join(",");
      if (!scene.holes.has(key)) errors.push(`${wire.name} ${end} off a hole, at ${key}`);
      if (used.has(key)) errors.push(`${wire.name} and ${used.get(key)} share the hole at ${key}`);
      else used.set(key, wire.name);
    }
    for (const end of wire.rails) {
      if (!scene.groundHoles.has(wire[end].join(","))) errors.push(`${wire.name} ends in a rail the art does not mark -, at ${wire[end].join(",")}`);
    }
    const [x, y] = wire.from;
    if (wire.beside && x > under.left && x < under.right && y > under.top && y < under.bottom) errors.push(`${wire.name} starts in a hole under the board's art`);
  }

  // No button's body is drawn over the board or over another button.
  const parts = [{ name: "the board", box: board.box }, ...scene.buttons.map((b) => ({ name: `the ${b.name} button`, box: b.box }))];
  for (let i = 0; i < parts.length; i++) {
    for (let k = i + 1; k < parts.length; k++) {
      if (overlap(parts[i].box, parts[k].box)) errors.push(`${parts[i].name} and ${parts[k].name} are drawn over each other`);
    }
  }
  return errors;
}

// A picture must stand alone: each id there once, every url(#...) and href="#..." naming
// an id that is there, and no script, outside address or base64 data.
export function checkPicture(svg) {
  const errors = [];
  const ids = new Set();
  for (const m of svg.matchAll(/\sid="([^"]*)"/g)) {
    if (ids.has(m[1])) errors.push(`the id ${m[1]} is there more than once`);
    ids.add(m[1]);
  }
  for (const m of svg.matchAll(/url\(#([^)]*)\)|\shref="#([^"]*)"/g)) {
    const id = m[1] ?? m[2];
    if (!ids.has(id)) errors.push(`${m[0].trim()} names an id that is not there`);
  }
  const rest = svg.replace('xmlns="http://www.w3.org/2000/svg"', "");
  if (/<script\b/.test(rest)) errors.push("the picture has a script");
  if (/base64/.test(rest)) errors.push("the picture has base64 data");
  if (/https?:|\shref="(?!#)|url\((?!#)|xlink:/.test(rest)) errors.push("the picture names an address outside itself");
  return [...new Set(errors)];
}

// ---- The picture ----

// One art file as a <symbol>, with its XML header gone and its ids and class names given
// a prefix, so two art files cannot name the same thing.
function embed(svg, prefix) {
  const open = svg.match(/<svg\b[^>]*>/);
  let inner = svg.slice(open.index + open[0].length, svg.lastIndexOf("</svg>"));
  let css = "";
  inner = inner.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/g, (_, text) => {
    css += text;
    return "";
  });
  css = css.replace(/([^{}]+)\{/g, (_, selectors) => `${selectors.replace(/\.([\w-]+)/g, `.${prefix}-$1`)}{`);
  inner = inner
    .replace(/(\s)id="/g, `$1id="${prefix}-`)
    .replace(/(\s)class="([^"]*)"/g, (_, space, names) => `${space}class="${names.trim().split(/\s+/).map((n) => `${prefix}-${n}`).join(" ")}"`)
    .replace(/(\s)(?:xlink:)?href="#/g, `$1href="#${prefix}-`);
  const refs = (text) => text.replace(/url\(#/g, `url(#${prefix}-`);
  return { css: refs(css), symbol: `<symbol id="art-${prefix}" viewBox="${attr(open[0], "viewBox")}">${refs(inner).trim()}</symbol>` };
}

const FONT = "font-family:'Segoe UI',Helvetica,Arial,sans-serif";
const WIRE = 2.1; // how thick a wire is drawn

export function mockupSvg(scene, art) {
  const { width, height, board, plug } = scene;
  const parts = { breadboard: embed(art.breadboard, "breadboard"), plug: embed(art.plug, "plug"), board: embed(art.board, "board"), button: embed(art.button, "button") };
  const css = [
    `.name{${FONT};font-size:7px;font-weight:600;fill:#1f2328}`,
    `.words{${FONT};font-size:6px;fill:#1f2328}`,
    board.names ? `.pin{${FONT};font-size:3.4px;font-weight:600;fill:#ffffff;stroke:${board.names};stroke-width:.9px;paint-order:stroke}` : "",
    board.patch ? `.patch{${FONT};font-size:${board.patch.size}px;font-weight:700;fill:#ffffff}` : "",
    scene.buttons.some((b) => b.clipped) ? ".tab{fill:#d9d9d9;stroke:#8a8a8a;stroke-width:.3px}" : "",
  ];
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r2(width * 3)}" height="${r2(height * 3)}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">`,
    `<title id="title">${esc(scene.title)}</title>`,
    `<desc id="desc">${esc(scene.desc)}</desc>`,
    `<style>${css.join("")}${Object.values(parts).map((part) => part.css).join("")}</style>`,
    "<defs>",
    ...Object.values(parts).map((part) => part.symbol),
    "</defs>",
    `<rect width="${width}" height="${height}" fill="#ffffff"/>`,
  ];
  for (const b of scene.breadboards) out.push(`<use href="#art-breadboard" x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}"/>`);

  // The plug goes under the board, so the board's socket covers the end of its tip.
  const [, , plugWidth, plugHeight] = viewBox(art.plug);
  out.push(`<use href="#art-plug" width="${plugWidth}" height="${plugHeight}" transform="matrix(${plug.matrix.join(" ")})"/>`);
  out.push(`<g transform="matrix(${board.matrix.join(" ")})">`);
  out.push(`<use href="#art-board" width="${board.width}" height="${board.height}"/>`);
  if (board.patch) {
    const { box, fill, text, at, length } = board.patch;
    out.push(`<rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${fill}"/>`);
    out.push(`<text class="patch" transform="translate(${at[0]} ${at[1]}) rotate(-90)" textLength="${length}" lengthAdjust="spacingAndGlyphs">${esc(text)}</text>`);
  }
  out.push("</g>");
  if (board.names) {
    for (const pin of board.pins) {
      const left = pin.side === "left";
      out.push(`<text class="pin" x="${r2(pin.hole[0] + (left ? 2.7 : -2.7))}" y="${r2(pin.hole[1] + 1.2)}" text-anchor="${left ? "start" : "end"}">${esc(pin.printed)}</text>`);
    }
  }

  const { scale, body } = scene.button;
  for (const b of scene.buttons) {
    if (!b.clipped) {
      out.push(`<use href="#art-button" x="${r2(b.x - scale * (body.x + body.w / 2))}" y="${r2(b.y - scale * (body.y + body.h / 2))}" width="${r2(scale * scene.button.width)}" height="${r2(scale * scene.button.height)}"/>`);
      continue;
    }
    for (const [x, y] of b.legs) {
      const tabLeft = x < b.x ? x - 3.6 : x - 1.2;
      out.push(`<rect class="tab" x="${r2(tabLeft)}" y="${r2(y - 1.5)}" width="4.8" height="3" rx=".5"/>`);
    }
    const side = r2(b.box.right - b.box.left);
    const cut = [body.x - BUTTON_EDGE, body.y - BUTTON_EDGE, body.w + BUTTON_EDGE * 2, body.h + BUTTON_EDGE * 2].map(r2);
    out.push(`<svg x="${b.box.left}" y="${b.box.top}" width="${side}" height="${side}" viewBox="${cut.join(" ")}"><use href="#art-button" width="${scene.button.width}" height="${scene.button.height}"/></svg>`);
  }

  for (const wire of scene.wires) {
    out.push(`<path d="${wire.d}" fill="none" stroke="#000000" stroke-opacity=".3" stroke-width="${r2(WIRE + 1)}" stroke-linecap="round"/>`);
    out.push(`<path d="${wire.d}" fill="none" stroke="${wire.colour}" stroke-width="${WIRE}" stroke-linecap="round"/>`);
    for (const [x, y] of [wire.from, wire.to]) out.push(`<circle cx="${x}" cy="${y}" r="1.7" fill="${wire.colour}" stroke="#ffffff" stroke-width=".45"/>`);
  }

  scene.breadboards.forEach((b, index) => out.push(`<text class="name" x="${b.x}" y="${r2(b.y - 5)}">Breadboard ${index + 1}</text>`));
  out.push(`<text class="words" x="${MARGIN}" y="${r2(scene.top + scene.breadboards[0].height + 12)}">Coloured wires join each button to its pin. Black wires are ground (GND).</text>`);
  out.push("</svg>");
  return `${out.join("\n")}\n`;
}
