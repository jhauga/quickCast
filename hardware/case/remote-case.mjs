// The quickCast remote's printable case: a tray that holds the board and battery,
// and a lid that holds the 15 buttons, joined by three M8 screws whose threads are
// printed in the lid's posts. Also a small test piece with one threaded post, its
// head recess and one button socket. All sizes are in millimetres.
// Board sizes come from ../feather-esp32-s3.json. Values marked TODO are first
// guesses to confirm with calipers and a test print.
//
// Coordinates, as the remote lies face up: x runs across (0 is the middle),
// y runs along it from the USB-C end (0) to the top, z runs up from the back (0).
//
// The solids are built with Manifold (manifold-3d), whose results are always closed,
// so the STL files need no repair before slicing.
import { readFileSync } from "node:fs";

const BOARD = JSON.parse(readFileSync(new URL("../feather-esp32-s3.json", import.meta.url), "utf8"));

// Button grid, as seen from the front: PLAN.md section 7.2. Five columns, seven rows.
export const GRID = [
  ["home", null, null, null, "mouse"],
  [null, null, "up", null, null],
  [null, "left", "ok", "right", null],
  [null, null, "down", null, null],
  ["back", null, null, null, "bookmark"],
  ["volumeDown", null, "playPause", null, "volumeUp"],
  ["preset1", null, "preset2", null, "preset3"],
];

export const PARAMS = {
  wall: 2.0,
  floor: 2.0,
  lid: 1.6, // TODO: confirm against the buttons, so the plunger stands above the lid
  innerHeight: 13.65, // the screw posts set this: the board and battery need 10
  cornerRadius: 6.0,
  innerWidth: 72.0,

  // Button centres: x for each column, and y down from the top row for each row.
  columnX: [-26, -14, 0, 14, 26],
  rowFromTop: [0, 17, 31, 45, 62, 79, 96],
  topMargin: 15.0, // inside the wall, to the centre of the top row
  switchSize: 12.0, // Adafruit 1119: "12mm square, 6mm tall"
  switchClearance: 0.3,
  frameWall: 1.2,
  frameDepth: 3.0, // TODO: confirm against the button body height
  plungerHole: 8.0, // TODO: measure the plunger of Adafruit 1119

  gapToElectronics: 17.5, // leaves room for a screw between the board and the bottom row of buttons
  usbGap: 0.3, // from the inside of the end wall to the face of the USB-C socket
  boardSideGap: 1.6, // keeps the board's edge clear of the lid's lip
  standoff: 3.0,
  standoffDiameter: 5.0,
  pinHeight: 1.8,
  pinFit: 0.25, // pins are this much narrower than the board's holes
  usbOpening: { width: 13.0, height: 7.5 }, // room for the grip of a USB-C plug

  battery: { length: 36.0, width: 17.0, height: 7.8 }, // Adafruit 3898: "~36mm x 17mm x 7.8mm"
  batteryClearance: 1.5,
  batteryGapToBoard: 4.0,
  batteryRib: { width: 1.6, height: 3.0, radius: 0.7 },

  switchSlot: { length: 8.0, height: 4.0 }, // TODO: check against the Adafruit 805 slide switch
  switchFromEnd: 35.0, // centre of the switch slot in the left wall, from the USB-C end

  lip: { width: 1.2, height: 2.0, gap: 0.25 },

  // Three M8 x 1.25 x 10 mm button head socket cap screws (ISO 7380, ASME B18.3.4M) come
  // up through the back, and turn into threads printed in the lid's posts.
  screw: {
    size: 8.0,
    pitch: 1.25,
    length: 10.0, // under the head
    head: 14.0, // largest head diameter the standard allows
    headHeight: 4.4, // largest head height the standard allows
    hole: 0.3, // the printed thread is this much over the nominal M8 profile
    post: 13.0, // outside of each lid post
    entry: 0.8, // 45-degree countersink at the mouth of the thread, this much wider on each side
    clearance: 9.0, // ISO 273 medium, through the plastic under the head
    headGap: 0.3, // around the head in its recess
    headSink: 0.2, // the head sits this far inside the back
    underHead: 2.0, // the plastic the head pulls on
    towerWall: 2.0, // plastic around the head's recess
    postGap: 0.3, // between the tray's tower and the lid's post
    edge: 1.2, // from a tower to the outside of the case
    boardGap: 0.5, // from a tower to the board
    layer: 0.2, // each of the two bridging layers over a head's recess
  },
};

// Least plastic the fit checks accept, and the printer bed every part must fit on.
export const LIMITS = { aroundThread: 2.0, underHead: 2.0, closedEnd: 1.2, tipGap: 0.5, turns: 4, toBattery: 2.0, bed: 220, bedMargin: 5 };

// ISO 68-1: the internal thread's minor diameter is D - 1.082532 P.
const minorDiameter = (s) => s.size - 1.082532 * s.pitch;

export function layout(p = PARAMS) {
  const s = p.screw;
  const outerWidth = p.innerWidth + 2 * p.wall;
  const frame = p.switchSize + 2 * p.switchClearance + 2 * p.frameWall;
  const fieldHeight = p.rowFromTop[p.rowFromTop.length - 1] + frame;
  const board = BOARD.outline;
  const electronicsLength = p.usbGap + BOARD.usbOverhang + board.length + 2;
  const innerLength = p.topMargin - frame / 2 + fieldHeight + p.gapToElectronics + electronicsLength;
  const outerLength = innerLength + 2 * p.wall;
  const top = p.wall + innerLength; // inside face of the top wall
  const floorTop = p.floor;
  const lidUnder = p.floor + p.innerHeight;

  const buttons = [];
  GRID.forEach((row, r) =>
    row.forEach((id, c) => {
      if (id) buttons.push({ id, x: p.columnX[c], y: top - p.topMargin - p.rowFromTop[r], row: r, col: c });
    }),
  );

  // The board lies component side up, USB-C towards y = 0, long header on the right.
  const boardRight = p.innerWidth / 2 - p.boardSideGap;
  const boardY0 = p.wall + p.usbGap + BOARD.usbOverhang;
  const boardToCase = (bx, by) => ({ x: boardRight - by, y: boardY0 + bx });
  const holes = BOARD.holes.map((h) => ({ ...boardToCase(h.x, h.y), diameter: h.diameter }));
  const boardZ = floorTop + p.standoff;
  const usbCentre = { x: boardToCase(0, board.width / 2).x, z: boardZ + (1.58 + 4.79) / 2 }; // connector measured in the board's STL

  const batteryRight = boardRight - board.width - p.batteryGapToBoard;
  const batteryBay = {
    xMin: batteryRight - p.battery.width - 2 * p.batteryClearance,
    xMax: batteryRight,
    yMin: p.wall + 8,
    yMax: p.wall + 8 + p.battery.length + 2 * p.batteryClearance,
  };

  // Each screw, from the back: the head in its recess, the plastic it pulls on (the top
  // of a tower in the tray), a small gap, then the lid's post with the thread, which runs
  // up to the lid itself. The lid closes the end, so no screw tip shows.
  const recessDiameter = s.head + 2 * s.headGap;
  const recessDepth = s.headSink + s.headHeight;
  const towerTop = recessDepth + s.underHead;
  const postBottom = towerTop + s.postGap;
  const tip = recessDepth + s.length;
  const thread = {
    recessDiameter,
    recessDepth,
    towerTop,
    postBottom,
    tip,
    towerRadius: recessDiameter / 2 + s.towerWall,
    postRadius: s.post / 2,
    length: lidUnder - postBottom,
    major: s.size + s.hole,
    minor: minorDiameter(s) + s.hole,
    aroundThread: (s.post - s.size - s.hole) / 2,
    underHead: towerTop - recessDepth,
    closedEnd: p.lid,
    tipGap: lidUnder - tip,
    engaged: tip - postBottom,
  };

  // At the USB-C end on the switch side, just past the board, and between Home and Mouse.
  // The board fills the corner beside the USB-C socket, so that corner has no screw.
  const towerR = thread.towerRadius;
  const sideX = outerWidth / 2 - s.edge - towerR;
  const screws = [
    { x: -sideX, y: s.edge + towerR },
    { x: sideX, y: boardY0 + board.length + s.boardGap + towerR },
    { x: 0, y: outerLength - s.edge - towerR },
  ];

  return {
    outerWidth, outerLength, innerLength, top, frame, floorTop, lidUnder,
    thickness: p.floor + p.innerHeight + p.lid,
    buttons, holes, boardZ, boardRight, boardY0, usbCentre, batteryBay, screws, thread,
    boardTop: boardZ + BOARD.tallestPart,
  };
}

// ---- Fit checks: returns a list of problems, empty when everything fits ----

const rect = (xMin, xMax, yMin, yMax) => ({ xMin, xMax, yMin, yMax });
const rectsOverlap = (a, b) => a.xMin < b.xMax && b.xMin < a.xMax && a.yMin < b.yMax && b.yMin < a.yMax;
const circleHitsRect = (c, r, box) => {
  const dx = Math.max(box.xMin - c.x, 0, c.x - box.xMax);
  const dy = Math.max(box.yMin - c.y, 0, c.y - box.yMax);
  return dx * dx + dy * dy < r * r;
};
// Whether a circle lies inside a rounded rectangle centred on x = 0.
const circleInRounded = (c, r, width, yMin, yMax, cornerRadius) => {
  const inner = Math.max(cornerRadius - r, 0);
  const halfW = width / 2 - r - inner;
  const lo = yMin + r + inner;
  const hi = yMax - r - inner;
  const dx = Math.max(Math.abs(c.x) - halfW, 0);
  const dy = Math.max(lo - c.y, 0, c.y - hi);
  return halfW >= 0 && hi >= lo && dx * dx + dy * dy <= inner * inner + 1e-9;
};
const mm = (value) => value.toFixed(2);

export function checkLayout(p = PARAMS, buttonIds = []) {
  const L = layout(p);
  const T = L.thread;
  const s = p.screw;
  const errors = [];
  const half = L.frame / 2;
  const frames = L.buttons.map((b) => ({ id: b.id, ...rect(b.x - half, b.x + half, b.y - half, b.y + half) }));
  const lipInside = rect(
    -p.innerWidth / 2 + p.lip.gap + p.lip.width,
    p.innerWidth / 2 - p.lip.gap - p.lip.width,
    p.wall + p.lip.gap + p.lip.width,
    L.top - p.lip.gap - p.lip.width,
  );
  const board = rect(L.boardRight - BOARD.outline.width, L.boardRight, L.boardY0 - BOARD.usbOverhang, L.boardY0 + BOARD.outline.length);
  const battery = L.batteryBay;
  const switchZone = rect(-L.outerWidth / 2, -p.innerWidth / 2 + 8, p.switchFromEnd - p.switchSlot.length / 2 - 2, p.switchFromEnd + p.switchSlot.length / 2 + 2);
  const usbZone = rect(L.usbCentre.x - p.usbOpening.width / 2 - 2, L.usbCentre.x + p.usbOpening.width / 2 + 2, 0, p.wall + 2);

  const ids = L.buttons.map((b) => b.id);
  for (const id of buttonIds) if (!ids.includes(id)) errors.push(`no socket for the ${id} button`);
  for (const id of ids) if (buttonIds.length && !buttonIds.includes(id)) errors.push(`socket for ${id}, which keymap.json does not have`);

  // Neighbouring sockets may share a wall, but there must be at least one wall's width between buttons.
  const pocket = p.switchSize + 2 * p.switchClearance;
  frames.forEach((a, i) => {
    L.buttons.slice(i + 1).forEach((b) => {
      const gap = Math.max(Math.abs(L.buttons[i].x - b.x), Math.abs(L.buttons[i].y - b.y)) - pocket;
      if (gap < p.frameWall - 1e-6) errors.push(`the ${a.id} and ${b.id} sockets leave only ${gap.toFixed(2)} mm between them`);
    });
    if (a.xMin < lipInside.xMin || a.xMax > lipInside.xMax || a.yMin < lipInside.yMin || a.yMax > lipInside.yMax) errors.push(`the ${a.id} socket hits the lid's lip`);
    if (rectsOverlap(a, board)) errors.push(`the ${a.id} socket is over the board`);
    if (rectsOverlap(a, battery)) errors.push(`the ${a.id} socket is over the battery`);
  });

  // The thread, the plastic around it, and how far the screw reaches into it.
  const turns = T.length / s.pitch;
  if (Math.abs(turns - Math.round(turns)) > 1e-6) errors.push(`the thread is ${mm(T.length)} mm long, ${turns.toFixed(2)} turns: make it a whole number of turns`);
  if (T.aroundThread < LIMITS.aroundThread - 1e-9) errors.push(`only ${mm(T.aroundThread)} mm of plastic around each thread`);
  if (T.underHead < LIMITS.underHead - 1e-9) errors.push(`only ${mm(T.underHead)} mm of plastic under each screw head`);
  if (T.closedEnd < LIMITS.closedEnd - 1e-9) errors.push(`only ${mm(T.closedEnd)} mm of plastic over the end of each thread`);
  if (T.tipGap < LIMITS.tipGap - 1e-9) errors.push(`the screw is too long: its tip comes ${mm(T.tipGap)} mm from the end of the thread`);
  if (T.engaged < LIMITS.turns * s.pitch - 1e-9) errors.push(`the screw reaches only ${(T.engaged / s.pitch).toFixed(1)} turns into the thread`);
  if (s.headSink < 0) errors.push("the screw heads stand out of the back");
  if (s.clearance <= s.size || s.clearance >= s.head) errors.push("the screw's clearance hole must be wider than the screw and narrower than its head");

  L.screws.forEach((c, i) => {
    const where = `screw ${i + 1}`;
    const tower = T.towerRadius;
    for (const f of frames) if (circleHitsRect(c, tower, f)) errors.push(`${where} hits the ${f.id} socket`);
    if (circleHitsRect(c, tower, board)) errors.push(`${where} hits the board`);
    if (circleHitsRect(c, tower + LIMITS.toBattery, battery)) errors.push(`${where} is within ${LIMITS.toBattery} mm of the battery`);
    if (circleHitsRect(c, tower, switchZone)) errors.push(`${where} hits the switch`);
    if (circleHitsRect(c, tower, usbZone)) errors.push(`${where} is in the way of the USB-C opening`);
    for (const h of L.holes) if (Math.hypot(c.x - h.x, c.y - h.y) < tower + p.standoffDiameter / 2) errors.push(`${where} hits a board standoff`);
    if (!circleInRounded(c, tower, L.outerWidth, 0, L.outerLength, p.cornerRadius)) errors.push(`${where}'s tower comes out of the side of the case`);
    if (!circleInRounded(c, T.postRadius + p.lip.gap, p.innerWidth, p.wall, L.top, p.cornerRadius - p.wall)) errors.push(`${where}'s post hits the tray's wall`);
  });

  if (L.boardRight > lipInside.xMax) errors.push("the board's edge is under the lid's lip");
  if (rectsOverlap(board, battery)) errors.push("the battery overlaps the board");
  if (battery.xMax - battery.xMin < p.battery.width + 2 * p.batteryClearance - 1e-6 || battery.yMax - battery.yMin < p.battery.length + 2 * p.batteryClearance - 1e-6) {
    errors.push("the battery space is smaller than the battery");
  }
  if (battery.xMin - p.batteryRib.width < -p.innerWidth / 2) errors.push("the battery space is outside the case");
  if (rectsOverlap(battery, switchZone)) errors.push("the switch is inside the battery space");
  for (const h of L.holes) if (circleHitsRect(h, p.standoffDiameter / 2 + 2, battery)) errors.push("a board standoff is within 2 mm of the battery");
  if (L.floorTop + p.battery.height > L.lidUnder - 1) errors.push("the battery is taller than the space under the lid");
  if (L.boardTop > L.lidUnder - 0.4) errors.push("the board's tallest part touches the lid");

  const usb = { xMin: L.usbCentre.x - 4.47, xMax: L.usbCentre.x + 4.47, zMin: L.boardZ + 1.58, zMax: L.boardZ + 4.79 };
  const opening = { xMin: L.usbCentre.x - p.usbOpening.width / 2, xMax: L.usbCentre.x + p.usbOpening.width / 2, zMin: L.usbCentre.z - p.usbOpening.height / 2, zMax: L.usbCentre.z + p.usbOpening.height / 2 };
  if (usb.xMin < opening.xMin || usb.xMax > opening.xMax || usb.zMin < opening.zMin || usb.zMax > opening.zMax) errors.push("the USB-C opening does not line up with the socket");
  if (opening.zMax > L.lidUnder) errors.push("the USB-C opening is taller than the tray's wall");

  const room = LIMITS.bed - 2 * LIMITS.bedMargin;
  if (L.outerWidth > room || L.outerLength > room) errors.push(`the case is ${mm(L.outerWidth)} x ${mm(L.outerLength)} mm: each part must fit in ${room} x ${room} mm of a ${LIMITS.bed} x ${LIMITS.bed} mm bed`);
  return errors;
}

// ---- Solids ----

let kit = null;

// Loads Manifold's WebAssembly once. Only the solids need it, not the layout or the checks.
export async function solids() {
  if (!kit) {
    const { default: Module } = await import("manifold-3d");
    const wasm = await Module();
    wasm.setup();
    kit = wasm;
  }
  return kit;
}

const SEGMENTS = 48;

function shapes({ Manifold, CrossSection }) {
  const box = (w, l, h, x, y, z) => Manifold.cube([w, l, h], true).translate([x, y, z + h / 2]);
  const cyl = (d, h, x, y, z, segments = SEGMENTS) => Manifold.cylinder(h, d / 2, d / 2, segments).translate([x, y, z]);
  const cone = (d0, d1, h, x, y, z) => Manifold.cylinder(h, d0 / 2, d1 / 2, SEGMENTS).translate([x, y, z]);
  const slab = (w, l, h, r, x, y, z) => {
    const outline = r > 0 ? CrossSection.square([w - 2 * r, l - 2 * r], true).offset(r, "Round", 2, SEGMENTS) : CrossSection.square([w, l], true);
    return outline.extrude(h).translate([x, y, z]);
  };
  // A bar with every edge rounded: the hull of a ball at each corner.
  const roundedBar = (w, l, h, r, x, y, z) => {
    const balls = [];
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [0, 1])
      balls.push(Manifold.sphere(r, 16).translate([x + dx * (w / 2 - r), y + dy * (l / 2 - r), z + r + dz * (h - 2 * r)]));
    return Manifold.hull(balls);
  };
  return { box, cyl, cone, slab, roundedBar };
}

// The shape that cuts the threaded hole: a closed surface whose radius at each angle and
// height follows the internal ISO thread profile along a right-hand helix, widened at the
// mouth by a 45-degree countersink. It runs from z0 (below the post, in the air) to z1.
function threadCutter({ Manifold, Mesh }, T, s, z0, z1, x, y) {
  const rMaj = T.major / 2;
  const rMin = T.minor / 2;
  const depth = rMaj - rMin;
  const flat = s.pitch / 8; // at the major diameter
  const flank = depth * Math.tan(Math.PI / 6);
  const crest = s.pitch - flat - 2 * flank; // at the minor diameter, P / 4
  const profile = (u) => {
    if (u < flat) return rMaj;
    if (u < flat + flank) return rMaj - ((u - flat) / flank) * depth;
    if (u < flat + flank + crest) return rMin;
    return rMin + ((u - flat - flank - crest) / flank) * depth;
  };
  const entryRadius = rMaj + s.entry;
  const segments = SEGMENTS;
  const rings = Math.ceil((z1 - z0) / (s.pitch / 16));
  const points = [];
  for (let j = 0; j <= rings; j++) {
    const z = z0 + ((z1 - z0) * j) / rings;
    for (let i = 0; i < segments; i++) {
      const angle = (2 * Math.PI * i) / segments;
      const u = ((((z - T.postBottom) - (s.pitch * i) / segments) % s.pitch) + s.pitch) % s.pitch;
      const r = Math.max(profile(u), entryRadius - (z - T.postBottom));
      points.push(x + r * Math.cos(angle), y + r * Math.sin(angle), z);
    }
  }
  const bottom = points.length / 3;
  points.push(x, y, z0, x, y, z1);
  const v = (i, j) => j * segments + (i % segments);
  const triangles = [];
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < segments; i++) triangles.push(v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i, j + 1));
  }
  for (let i = 0; i < segments; i++) triangles.push(bottom, v(i + 1, 0), v(i, 0), bottom + 1, v(i, rings), v(i + 1, rings));
  return new Manifold(new Mesh({ numProp: 3, vertProperties: new Float32Array(points), triVerts: new Uint32Array(triangles) }));
}

// A tower in the tray: the head's recess opens in the back, with a small chamfer for the
// first layer's spread. Over it, two bridging layers (a slot, then a square) let the
// plastic the head pulls on print without supports. Then the clearance hole.
function screwTower(k, sh, p, T, c, floorUnder) {
  const s = p.screw;
  const body = sh.cyl(2 * T.towerRadius, T.towerTop - floorUnder, c.x, c.y, floorUnder);
  const recess = sh.cyl(T.recessDiameter, T.recessDepth + 0.5, c.x, c.y, -0.5);
  const chamfer = sh.cone(T.recessDiameter + 2, T.recessDiameter, 1.0, c.x, c.y, -0.5);
  const slot = k.Manifold.intersection(
    sh.box(s.clearance, T.recessDiameter, s.layer, c.x, c.y, T.recessDepth),
    sh.cyl(T.recessDiameter, s.layer, c.x, c.y, T.recessDepth),
  );
  const square = sh.box(s.clearance, s.clearance, s.layer, c.x, c.y, T.recessDepth + s.layer);
  const hole = sh.cyl(s.clearance, T.towerTop - T.recessDepth - 2 * s.layer + 1, c.x, c.y, T.recessDepth + 2 * s.layer);
  return { body, cuts: [recess, chamfer, slot, square, hole] };
}

// A post under the lid, threaded from its open end up to the lid, which closes it.
function screwPost(k, sh, p, T, c, L) {
  const body = sh.cyl(p.screw.post, L.lidUnder - T.postBottom + p.lid / 2, c.x, c.y, T.postBottom, 64);
  return { body, cut: threadCutter(k, T, p.screw, T.postBottom - 0.6, L.lidUnder, c.x, c.y) };
}

// ---- Tray: holds the board and the battery ----

export function tray(k, p = PARAMS) {
  const L = layout(p);
  const sh = shapes(k);
  const { Manifold } = k;
  const cy = L.outerLength / 2;
  const shell = sh.slab(L.outerWidth, L.outerLength, p.floor + p.innerHeight, p.cornerRadius, 0, cy, 0)
    .subtract(sh.slab(p.innerWidth, L.innerLength, p.innerHeight + 1, p.cornerRadius - p.wall, 0, cy, p.floor));

  const supports = L.holes.flatMap((h) => [
    sh.cyl(p.standoffDiameter, p.standoff, h.x, h.y, L.floorTop - 0.01),
    sh.cyl(h.diameter - p.pinFit, p.pinHeight + 0.01, h.x, h.y, L.boardZ - 0.01),
  ]);

  // Low ribs with rounded tops keep the battery in place without sharp edges, on three
  // sides. The side towards the board stays open for the battery's lead.
  const bay = L.batteryBay;
  const rib = p.batteryRib;
  const bayLength = bay.yMax - bay.yMin;
  const bayMid = (bay.yMin + bay.yMax) / 2;
  const ribZ = L.floorTop - rib.radius;
  const ribs = [
    sh.roundedBar(rib.width, bayLength, rib.height, rib.radius, bay.xMin - rib.width / 2, bayMid, ribZ),
    sh.roundedBar(bay.xMax - bay.xMin, rib.width, rib.height, rib.radius, (bay.xMin + bay.xMax) / 2, bay.yMax + rib.width / 2, ribZ),
    sh.roundedBar(bay.xMax - bay.xMin, rib.width, rib.height, rib.radius, (bay.xMin + bay.xMax) / 2, bay.yMin - rib.width / 2, ribZ),
  ];

  const towers = L.screws.map((c) => screwTower(k, sh, p, L.thread, c, 0));
  const cuts = [
    // USB-C opening in the end wall.
    sh.box(p.usbOpening.width, p.wall * 3, p.usbOpening.height, L.usbCentre.x, 0, L.usbCentre.z - p.usbOpening.height / 2),
    // Slide switch slot in the left wall.
    sh.box(p.wall * 3, p.switchSlot.length, p.switchSlot.height, -L.outerWidth / 2, p.switchFromEnd, L.floorTop + 2),
    ...towers.flatMap((t) => t.cuts),
  ];
  return Manifold.union([shell, ...supports, ...ribs, ...towers.map((t) => t.body)]).subtract(Manifold.union(cuts));
}

// ---- Lid: holds the buttons ----

function socket(sh, p, L, b) {
  const pocket = p.switchSize + 2 * p.switchClearance;
  return sh.box(L.frame, L.frame, p.frameDepth + 0.01, b.x, b.y, L.lidUnder - p.frameDepth)
    .subtract(sh.box(pocket, pocket, p.frameDepth + 1, b.x, b.y, L.lidUnder - p.frameDepth - 0.5));
}

const plungerHole = (sh, p, L, b) => sh.cyl(p.plungerHole, p.lid + 2, b.x, b.y, L.lidUnder - 1);

export function lid(k, p = PARAMS) {
  const L = layout(p);
  const sh = shapes(k);
  const { Manifold } = k;
  const cy = L.outerLength / 2;
  const plate = sh.slab(L.outerWidth, L.outerLength, p.lid, p.cornerRadius, 0, cy, L.lidUnder);

  // A lip just inside the tray's walls keeps the lid in line.
  const lipOuterW = p.innerWidth - 2 * p.lip.gap;
  const lipOuterL = L.innerLength - 2 * p.lip.gap;
  const lipRadius = p.cornerRadius - p.wall - p.lip.gap;
  const lip = sh.slab(lipOuterW, lipOuterL, p.lip.height + 0.01, lipRadius, 0, cy, L.lidUnder - p.lip.height)
    .subtract(sh.slab(lipOuterW - 2 * p.lip.width, lipOuterL - 2 * p.lip.width, p.lip.height + 1, Math.max(lipRadius - p.lip.width, 0.5), 0, cy, L.lidUnder - p.lip.height - 0.5));

  const sockets = L.buttons.map((b) => socket(sh, p, L, b));
  const posts = L.screws.map((c) => screwPost(k, sh, p, L.thread, c, L));
  const holes = [...L.buttons.map((b) => plungerHole(sh, p, L, b)), ...posts.map((post) => post.cut)];
  return Manifold.union([plate, lip, ...sockets, ...posts.map((post) => post.body)]).subtract(Manifold.union(holes));
}

// ---- Test piece: one threaded post with its head recess, and one button socket ----

// Two pieces, printed together before the case. A corner of the tray with one screw
// tower, which shows the head sits flush and the screw passes through. A corner of the
// lid with one threaded post and one button socket, which shows the screw turns and
// the button fits. Screw them together, then press the button.
export const TEST_PIECE = { floor: 26, lidWidth: 40, lidLength: 22, space: 10 };

function testPieces(k, p) {
  const L = layout(p);
  const T = L.thread;
  const sh = shapes(k);
  const { Manifold } = k;
  const tp = TEST_PIECE;

  const centre = { x: 0, y: 0 };
  const tower = screwTower(k, sh, p, T, centre, 0);
  const trayCorner = Manifold.union([sh.slab(tp.floor, tp.floor, p.floor, 3, 0, 0, 0), tower.body]).subtract(Manifold.union(tower.cuts));

  const postAt = { x: -tp.lidWidth / 4, y: 0 };
  const button = { x: tp.lidWidth / 4, y: 0 };
  const post = screwPost(k, sh, p, T, postAt, L);
  const lidCorner = Manifold.union([sh.slab(tp.lidWidth, tp.lidLength, p.lid, 3, 0, 0, L.lidUnder), socket(sh, p, L, button), post.body])
    .subtract(Manifold.union([plungerHole(sh, p, L, button), post.cut]));
  return { trayCorner, lidCorner };
}

// Parts turned the way they print: the tray on its floor, the lid on its face, and the
// test piece's two parts side by side on one plate.
export async function printable(p = PARAMS) {
  const k = await solids();
  const L = layout(p);
  const faceDown = (part) => part.rotate([180, 0, 0]).translate([0, 0, L.thickness]);
  const lidPart = faceDown(lid(k, p)).translate([0, L.outerLength, 0]);

  const { trayCorner, lidCorner } = testPieces(k, p);
  const tp = TEST_PIECE;
  const lidFlat = faceDown(lidCorner);
  const testPiece = trayCorner.add(lidFlat.translate([tp.floor / 2 + tp.space + tp.lidWidth / 2, 0, 0]));
  return { tray: tray(k, p), lid: lidPart, testPiece };
}
