// The quickCast remote's printable case: a tray that holds the board and battery,
// and a lid that holds the 15 buttons. All sizes are in millimetres.
// Board sizes come from ../feather-esp32-s3.json. Values marked TODO are first
// guesses to confirm with calipers and a test print.
//
// Coordinates, as the remote lies face up: x runs across (0 is the middle),
// y runs along it from the USB-C end (0) to the top, z runs up from the bottom (0).
import { readFileSync } from "node:fs";
import jscad from "@jscad/modeling";

const { primitives, booleans, transforms, extrusions } = jscad;
const { union, subtract } = booleans;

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
  innerHeight: 10.0,
  cornerRadius: 6.0,
  innerWidth: 72.0,

  // Button centres: x for each column, and y down from the top row for each row.
  columnX: [-26, -14, 0, 14, 26],
  rowFromTop: [0, 17, 31, 45, 62, 79, 96],
  topMargin: 15.0, // inside the wall, to the centre of the top row. Leaves room for the top screws
  switchSize: 12.0, // Adafruit 1119: "12mm square, 6mm tall"
  switchClearance: 0.3,
  frameWall: 1.2,
  frameDepth: 3.0, // TODO: confirm against the button body height
  plungerHole: 8.0, // TODO: measure the plunger of Adafruit 1119

  gapToElectronics: 6.0,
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
  screw: { pilot: 2.2, clearance: 2.8, head: 5.0, headDepth: 1.4, boss: 6.0 }, // five M2.5 x 10 mm screws
};

export function layout(p = PARAMS) {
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

  const inset = p.wall + p.screw.boss / 2 + 0.5;
  const halfOuter = outerWidth / 2;
  // Corners where there is room, and both sides between the board and the buttons.
  // The board fills the corner beside the USB-C socket, so it has no screw.
  const middleY = boardY0 + board.length + 1 + p.screw.boss / 2;
  const screws = [
    { x: -halfOuter + inset, y: inset },
    { x: -halfOuter + inset, y: middleY },
    { x: halfOuter - inset, y: middleY },
    { x: -halfOuter + inset, y: outerLength - inset },
    { x: halfOuter - inset, y: outerLength - inset },
  ];

  return {
    outerWidth, outerLength, innerLength, top, frame, floorTop, lidUnder,
    thickness: p.floor + p.innerHeight + p.lid,
    buttons, holes, boardZ, boardRight, boardY0, usbCentre, batteryBay, screws,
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

export function checkLayout(p = PARAMS, buttonIds = []) {
  const L = layout(p);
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
  const bossRadius = p.screw.boss / 2;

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

  L.screws.forEach((s, i) => {
    const where = `screw ${i + 1}`;
    for (const f of frames) if (circleHitsRect(s, bossRadius, f)) errors.push(`${where} hits the ${f.id} socket`);
    if (circleHitsRect(s, bossRadius, board)) errors.push(`${where} hits the board`);
    if (circleHitsRect(s, bossRadius + 2, battery)) errors.push(`${where} is within 2 mm of the battery`);
    if (circleHitsRect(s, bossRadius, switchZone)) errors.push(`${where} hits the switch`);
    if (Math.abs(s.x) + bossRadius > p.innerWidth / 2 || s.y - bossRadius < p.wall || s.y + bossRadius > L.top) errors.push(`${where} is outside the case`);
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
  return errors;
}

// ---- Small helpers ----

const box = (w, l, h, x, y, z) => primitives.cuboid({ size: [w, l, h], center: [x, y, z + h / 2] });
const cyl = (d, h, x, y, z) => primitives.cylinder({ radius: d / 2, height: h, center: [x, y, z + h / 2], segments: 40 });
const slab = (w, l, h, r, x, y, z) =>
  transforms.translate([x, y, z], extrusions.extrudeLinear({ height: h }, primitives.roundedRectangle({ size: [w, l], roundRadius: r, segments: 48 })));
const roundedBar = (w, l, h, r, x, y, z) => primitives.roundedCuboid({ size: [w, l, h], roundRadius: r, center: [x, y, z + h / 2], segments: 16 });

// ---- Tray: holds the board and the battery ----

export function tray(p = PARAMS) {
  const L = layout(p);
  const cy = L.outerLength / 2;
  const shell = subtract(
    slab(L.outerWidth, L.outerLength, p.floor + p.innerHeight, p.cornerRadius, 0, cy, 0),
    slab(p.innerWidth, L.innerLength, p.innerHeight + 1, p.cornerRadius - p.wall, 0, cy, p.floor),
  );

  const supports = L.holes.map((h) =>
    union(cyl(p.standoffDiameter, p.standoff, h.x, h.y, L.floorTop), cyl(h.diameter - p.pinFit, p.pinHeight, h.x, h.y, L.boardZ)),
  );

  // Low ribs with rounded tops keep the battery in place without sharp edges, on three
  // sides. The side towards the board stays open for the battery's lead.
  const bay = L.batteryBay;
  const rib = p.batteryRib;
  const bayLength = bay.yMax - bay.yMin;
  const bayMid = (bay.yMin + bay.yMax) / 2;
  const ribs = [
    roundedBar(rib.width, bayLength, rib.height, rib.radius, bay.xMin - rib.width / 2, bayMid, L.floorTop - rib.radius),
    roundedBar(bay.xMax - bay.xMin, rib.width, rib.height, rib.radius, (bay.xMin + bay.xMax) / 2, bay.yMax + rib.width / 2, L.floorTop - rib.radius),
    roundedBar(bay.xMax - bay.xMin, rib.width, rib.height, rib.radius, (bay.xMin + bay.xMax) / 2, bay.yMin - rib.width / 2, L.floorTop - rib.radius),
  ];

  const cuts = [
    // USB-C opening in the end wall.
    box(p.usbOpening.width, p.wall * 3, p.usbOpening.height, L.usbCentre.x, 0, L.usbCentre.z - p.usbOpening.height / 2),
    // Slide switch slot in the left wall.
    box(p.wall * 3, p.switchSlot.length, p.switchSlot.height, -L.outerWidth / 2, p.switchFromEnd, L.floorTop + 2),
    // Screw holes from underneath, with room for the head.
    ...L.screws.flatMap((s) => [cyl(p.screw.clearance, p.floor + 1, s.x, s.y, -0.5), cyl(p.screw.head, p.screw.headDepth, s.x, s.y, -0.01)]),
  ];

  return subtract(union(shell, ...supports, ...ribs), ...cuts);
}

// ---- Lid: holds the buttons ----

export function lid(p = PARAMS) {
  const L = layout(p);
  const cy = L.outerLength / 2;
  const plate = slab(L.outerWidth, L.outerLength, p.lid, p.cornerRadius, 0, cy, L.lidUnder);

  // A lip just inside the tray's walls keeps the lid in line.
  const lipOuterW = p.innerWidth - 2 * p.lip.gap;
  const lipOuterL = L.innerLength - 2 * p.lip.gap;
  const lipRadius = p.cornerRadius - p.wall - p.lip.gap;
  const lip = subtract(
    slab(lipOuterW, lipOuterL, p.lip.height, lipRadius, 0, cy, L.lidUnder - p.lip.height),
    slab(lipOuterW - 2 * p.lip.width, lipOuterL - 2 * p.lip.width, p.lip.height + 1, Math.max(lipRadius - p.lip.width, 0.5), 0, cy, L.lidUnder - p.lip.height - 0.5),
  );

  const pocket = p.switchSize + 2 * p.switchClearance;
  const frames = L.buttons.map((b) =>
    subtract(box(L.frame, L.frame, p.frameDepth, b.x, b.y, L.lidUnder - p.frameDepth), box(pocket, pocket, p.frameDepth + 1, b.x, b.y, L.lidUnder - p.frameDepth - 0.5)),
  );

  const bossHeight = L.lidUnder - L.floorTop;
  const bosses = L.screws.map((s) => subtract(cyl(p.screw.boss, bossHeight, s.x, s.y, L.floorTop), cyl(p.screw.pilot, bossHeight - 1, s.x, s.y, L.floorTop - 0.01)));

  const holes = L.buttons.map((b) => cyl(p.plungerHole, p.lid + 2, b.x, b.y, L.lidUnder - 1));
  return subtract(union(plate, lip, ...frames, ...bosses), ...holes);
}

// Parts turned the way they print: the tray on its floor, the lid on its face.
export function printable(p = PARAMS) {
  const L = layout(p);
  const lidPart = transforms.translate([0, L.outerLength, L.thickness], transforms.rotateX(Math.PI, lid(p)));
  return { tray: tray(p), lid: lidPart };
}
