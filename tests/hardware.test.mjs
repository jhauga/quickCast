import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import {
  WOKWI_DIR,
  boardPins,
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
  sketchButtons,
  sketchPins,
} from "../tools/lib/hardware.mjs";
import {
  BREADBOARD_GENERATED,
  DEV_BOARD_LAYOUT,
  DEV_BREADBOARD_GENERATED,
  MAX_WIRE_MM,
  breadboardLayout,
  breadboardSvg,
  checkBreadboard,
  wireLengthMm,
} from "../tools/lib/breadboard.mjs";
import { HALF_HOLE, checkMockup, checkPicture, loadArt, mockupPath, mockupScene, mockupSvg, readHoles } from "../tools/lib/mockup.mjs";
import { checkAll } from "../tools/hardware.mjs";
import { check as checkCase, checkPrintFiles, openEdges } from "../tools/case.mjs";
import { withTempDir, writeJson } from "./helpers.mjs";
import { encodePng, renderPng } from "../tools/lib/render3d.mjs";
import { GRID, PARAMS, checkLayout, layout } from "../hardware/case/remote-case.mjs";

const keymap = () => readJson(KEYMAP_PATH);
const board = loadBoard();
const sketch = readFileSync(join(WOKWI_DIR, "src", "sketch.ino"), "utf8");
const diagram = () => readJson(join(WOKWI_DIR, "diagram.json"));
const readme = readFileSync(join(WOKWI_DIR, "README.md"), "utf8");

describe("hardware files", () => {
  it("all agree with keymap.json", () => {
    assert.deepEqual(checkAll(), []);
  });

  it("put every button on a labelled board pin with the right GPIO", () => {
    assert.deepEqual(checkBoard(keymap(), board), []);
    const k = keymap();
    k.buttons[0].label = "A7";
    assert.match(checkBoard(k, board)[0], /no pin labelled A7/);
    const j = keymap();
    j.buttons[0].pin = 19;
    assert.match(checkBoard(j, board)[0], /A0 is GPIO 18 on the board/);
  });

  it("know how the board prints its pin labels", () => {
    const pins = boardPins(board);
    assert.equal(pins.get("D5").printed, "5");
    assert.equal(pins.get("A0").printed, "A0");
    assert.equal(pins.get("GND").row, "long");
  });

  it("keep every reserved pin that is on a header reserved there", () => {
    const pins = [...boardPins(board).values()];
    for (const reserved of keymap().board.reservedPins) {
      const onHeader = pins.find((pin) => pin.gpio === reserved.pin);
      if (onHeader) assert.ok(!keymap().buttons.some((b) => b.label === onHeader.signal), `GPIO ${reserved.pin}`);
    }
  });
});

describe("Wokwi simulation check", () => {
  it("reads the sketch's 15 buttons", () => {
    assert.equal(sketchButtons(sketch).length, 15);
  });

  it("fails when the sketch uses another pin or key", () => {
    assert.match(checkSketch(keymap(), sketch.replace('{"Up",          18,', '{"Up",          19,'))[0], /Up is on GPIO 19/);
    assert.match(checkSketch(keymap(), sketch.replace('"F24",', '"F23",'))[0], /Preset 3 sends "F23"/);
  });

  it("fails when a wire goes to the wrong pin", () => {
    const d = diagram();
    d.connections.find((c) => c[0] === "btnUp:1.r")[1] = "esp:19";
    assert.ok(checkDiagram(keymap(), d).some((e) => /nothing is wired to GPIO 18/.test(e)));
  });

  it("fails when a button's second leg no longer reaches GND", () => {
    const d = diagram();
    d.connections = d.connections.filter((c) => !(c[0] === "btnPreset1:2.r" && c[1] === "btnPreset2:2.l"));
    assert.ok(checkDiagram(keymap(), d).some((e) => /btnPreset2 \(Preset 2\) does not reach GND/.test(e)));
  });

  it("fails when two pins are joined", () => {
    const d = diagram();
    d.connections.push(["btnUp:1.l", "esp:17", "red", []]);
    assert.ok(checkDiagram(keymap(), d).some((e) => /joined to esp:17|wired to 2 buttons/.test(e)));
  });

  it("fails when the guide's pin table is wrong", () => {
    assert.match(checkWokwiReadme(keymap(), readme.replace("| Mouse | `36` | `SCK` |", "| Mouse | `35` | `SCK` |"))[0], /Mouse is 35\/SCK/);
  });
});

// The screen, the battery slider and the laptop light. Their wires are hidden in the
// picture, so each rule here is one that looking at the picture used to cover.
describe("Wokwi pretend parts check", () => {
  const wireOf = (d, node) => d.connections.find((c) => c[0] === node || c[1] === node);
  const errorsAfter = (change) => {
    const d = diagram();
    change(d);
    return checkPretendParts(keymap(), d, sketch);
  };
  const without = (node) => (d) => {
    d.connections = d.connections.filter((c) => c[0] !== node && c[1] !== node);
  };

  it("reads the sketch's pretend pins and passes on the real files", () => {
    const pins = sketchPins(sketch);
    assert.deepEqual(["LAPTOP_LED", "BATTERY_SLIDER", "TV_SCK", "TV_MOSI", "TV_DC", "TV_CS"].map((name) => pins.get(name)), [2, 7, 21, 40, 41, 42]);
    assert.deepEqual(checkPretendParts(keymap(), diagram(), sketch), []);
  });

  it("fails when a wire to a pretend part shows", () => {
    const errors = errorsAfter((d) => { wireOf(d, "tv:CS")[2] = "gold"; });
    assert.deepEqual(errors, ["diagram.json: the wire from tv:CS to esp:42 shows in gold. A wire to a pretend part is hidden with an empty colour"]);
    for (const node of ["tv:VCC", "battery:SIG", "laptopLed:C"]) {
      assert.ok(errorsAfter((d) => { wireOf(d, node)[2] = "red"; }).some((e) => e.includes(`from ${node} to`) && /shows in red/.test(e)), node);
    }
  });

  it("fails when a real wire is hidden", () => {
    assert.deepEqual(errorsAfter((d) => { wireOf(d, "btnUp:1.r")[2] = ""; }), ["diagram.json: the wire from btnUp:1.r to esp:18 is hidden. A real wire always has a colour"]);
    assert.ok(errorsAfter((d) => { wireOf(d, "btnHome:2.r")[2] = ""; }).some((e) => /from btnHome:2\.r to btnMouse:2\.l is hidden/.test(e)));
    assert.ok(errorsAfter((d) => { wireOf(d, "esp:GND.1")[2] = ""; }).some((e) => /from btnPreset1:2\.l to esp:GND\.1 is hidden/.test(e)));
    // The two Serial Monitor lines are hidden in the real file, and the real file passes.
    assert.equal(diagram().connections.filter((c) => c[1].startsWith("$serialMonitor:") && c[2] === "").length, 2);
  });

  it("fails when a pretend part is wired to a button's pin", () => {
    const errors = errorsAfter((d) => { wireOf(d, "laptopLed:A")[1] = "esp:5"; });
    assert.ok(errors.some((e) => /laptopLed:A is wired to GPIO 5, which keymap\.json gives to Home/.test(e)), errors.join("; "));
    const k = keymap();
    k.buttons.find((b) => b.id === "mouse").pin = 2;
    assert.ok(checkPretendParts(k, diagram(), sketch).some((e) => /laptopLed:A is wired to GPIO 2, which keymap\.json gives to Mouse/.test(e)));
  });

  it("fails when the sketch and the picture disagree on a pretend part's pin", () => {
    assert.deepEqual(checkPretendParts(keymap(), diagram(), sketch.replace("LAPTOP_LED = 2;", "LAPTOP_LED = 4;")), ["diagram.json: laptopLed:A is wired to esp:2, but sketch.ino has LAPTOP_LED = 4"]);
    assert.ok(errorsAfter((d) => { wireOf(d, "tv:SCK")[1] = "esp:20"; }).some((e) => /tv:SCK is wired to esp:20, but sketch\.ino has TV_SCK = 21/.test(e)));
    assert.ok(errorsAfter(without("battery:SIG")).some((e) => /battery:SIG is wired to nothing, but sketch\.ino has BATTERY_SLIDER = 7/.test(e)));
    assert.ok(checkPretendParts(keymap(), diagram(), sketch.replace("const int LAPTOP_LED", "const int LIGHT")).some((e) => /sketch\.ino: no pin is named LAPTOP_LED/.test(e)));
  });

  it("fails when the light's other leg does not reach GND", () => {
    assert.deepEqual(errorsAfter(without("laptopLed:C")), ["diagram.json: laptopLed:C does not reach GND"]);
    assert.ok(errorsAfter((d) => { wireOf(d, "laptopLed:C")[1] = "esp:3V3.1"; }).some((e) => /laptopLed:C does not reach GND/.test(e)));
  });

  it("fails when a wire names a part that is not in the picture", () => {
    assert.ok(errorsAfter((d) => { wireOf(d, "tv:GND")[0] = "screen:GND"; }).some((e) => /from screen:GND to esp:GND\.2 names a part that is not in the picture/.test(e)));
  });
});

describe("hardware/wiring.md", () => {
  it("has a pin table and drawing that are up to date", () => {
    const text = readFileSync(join(ROOT, "hardware", "wiring.md"), "utf8").replace(/\r\n/g, "\n");
    assert.equal(fillGenerated(text, keymap(), board), text);
  });

  it("changes when a button moves to another pin", () => {
    const text = readFileSync(join(ROOT, "hardware", "wiring.md"), "utf8").replace(/\r\n/g, "\n");
    const k = keymap();
    Object.assign(k.buttons.find((b) => b.id === "mouse"), { pin: 35, label: "MOSI" });
    const updated = fillGenerated(text, k, board);
    assert.notEqual(updated, text);
    assert.match(updated, /\| Mouse \| `MOSI` \| `MO` \| 16-pin row, pin 12 from the USB end \| 35 \|/);
  });
});

describe("printable case", () => {
  const ids = keymap().buttons.map((b) => b.id);

  it("fits everything, and its STL files match the design and are closed", async () => {
    assert.deepEqual(await checkCase(), []);
  });

  it("finds a G-code file sliced from an older STL file, or changed after slicing", () => {
    withTempDir((dir) => {
      const sha = (text) => createHash("sha256").update(text).digest("hex");
      mkdirSync(join(dir, "print"));
      writeFileSync(join(dir, "part.stl"), "solid part");
      writeFileSync(join(dir, "print", "part.gcode"), "G28\n");
      const record = join(dir, "print", "print-files.json");
      writeJson(record, { files: [{ gcode: "part.gcode", sha256: sha("G28\n"), madeFrom: [{ stl: "part.stl", sha256: sha("solid part") }] }] });
      assert.deepEqual(checkPrintFiles([record], dir), []);
      writeFileSync(join(dir, "part.stl"), "solid part, changed");
      assert.match(checkPrintFiles([record], dir).join("; "), /sliced from an older part\.stl/);
      writeFileSync(join(dir, "part.stl"), "solid part");
      writeFileSync(join(dir, "print", "part.gcode"), "G28\nG1 X5\n");
      assert.match(checkPrintFiles([record], dir).join("; "), /not the file the slicer wrote/);
    });
  });

  it("finds an STL file with a hole in it", () => {
    const face = (a, b, c) => [0, 0, 0, ...a, ...b, ...c];
    const solid = [face([0, 0, 0], [0, 1, 0], [1, 0, 0]), face([0, 0, 0], [1, 0, 0], [0, 0, 1]), face([0, 0, 0], [0, 0, 1], [0, 1, 0]), face([1, 0, 0], [0, 1, 0], [0, 0, 1])];
    const stl = (faces) => {
      const out = Buffer.alloc(84 + 50 * faces.length);
      out.writeUInt32LE(faces.length, 80);
      faces.forEach((values, t) => values.forEach((v, i) => out.writeFloatLE(v, 84 + 50 * t + 4 * i)));
      return out;
    };
    assert.equal(openEdges(stl(solid)), 0);
    assert.equal(openEdges(stl(solid.slice(1))), 3);
  });

  it("has the same button grid as the test remote on screen", () => {
    const remote = readFileSync(join(ROOT, "laptop", "gui", "js", "remote.js"), "utf8");
    const rows = [...remote.matchAll(/^\s*\[((?:"\w+"|null)(?:, (?:"\w+"|null))*)\],$/gm)].map((m) => JSON.parse(`[${m[1]}]`));
    assert.deepEqual(rows, GRID);
  });

  it("catches buttons, screws and parts that collide", () => {
    const cases = [
      [{ topMargin: 7 }, /screw 3 hits the up socket/],
      [{ gapToElectronics: 8 }, /screw 2 hits the preset3 socket/],
      [{ batteryGapToBoard: 9 }, /screw 1 is within 2 mm of the battery/],
      [{ innerHeight: 13 }, /whole number of turns/],
      [{ screw: { ...PARAMS.screw, post: 11 } }, /plastic around each thread/],
      [{ screw: { ...PARAMS.screw, underHead: 1.5 } }, /plastic under each screw head/],
      [{ screw: { ...PARAMS.screw, length: 12 } }, /screw is too long/],
      [{ lid: 1.0 }, /over the end of each thread/],
      [{ innerWidth: 210 }, /must fit in 210 x 210 mm/],
      [{ columnX: [-26, -13, 0, 13, 26] }, /leave only 0\.40 mm/],
      [{ switchFromEnd: 20 }, /screw 1 hits the switch/],
      [{ boardSideGap: 0.4 }, /board's edge is under the lid's lip/],
      [{ innerHeight: 8.5 }, /battery is taller/],
      [{ usbOpening: { width: 8, height: 7.5 } }, /USB-C opening does not line up/],
    ];
    for (const [change, expected] of cases) {
      const errors = checkLayout({ ...PARAMS, ...change }, ids);
      assert.ok(errors.some((e) => expected.test(e)), `${JSON.stringify(change)}: ${errors.join("; ")}`);
    }
  });

  it("is a remote-sized object", () => {
    const L = layout();
    assert.ok(L.outerWidth <= 80 && L.outerLength <= 200 && L.thickness <= 18, `${L.outerWidth} x ${L.outerLength} x ${L.thickness}`);
  });
});

describe("breadboard layout", () => {
  const fresh = () => breadboardLayout(keymap(), board);
  const errorsAfter = (change) => {
    const L = fresh();
    change(L);
    return checkBreadboard(L, keymap());
  };
  const wire = (L, id, kind) => L.wires.find((w) => w.button === id && w.kind === kind);

  it("places all 15 buttons with no problems", () => {
    const L = fresh();
    assert.equal(L.buttons.length, 15);
    assert.deepEqual(checkBreadboard(L, keymap()), []);
    assert.ok(L.wires.every((w) => wireLengthMm(w) <= MAX_WIRE_MM));
  });

  it("joins only its own pin to GND for every press, either way round", () => {
    const errors = errorsAfter((L) => {
      wire(L, "up", "ground").from.row = L.buttons.find((b) => b.id === "up").row;
    });
    assert.ok(errors.some((e) => /none pressed, .*A0.*GND|none pressed, .*GND.*A0/.test(e)), errors.join("; "));
    assert.ok(errors.some((e) => /pressing Down joins A0 and A1 and GND/.test(e)), errors.join("; "));
  });

  it("catches a pin wire in the wrong row beside the board", () => {
    const errors = errorsAfter((L) => {
      wire(L, "down", "pin").from.row += 1;
    });
    assert.ok(errors.some((e) => /pressing Down joins A1 instead of A1 and GND/.test(e)), errors.join("; "));
  });

  it("catches overlapping parts, shared holes, holes under the board and long wires", () => {
    const cases = [
      [(L) => { L.buttons.find((b) => b.id === "home").row = 20; }, /Home and the board overlap/],
      [(L) => { L.buttons.find((b) => b.id === "down").row = 4; }, /Up and Down overlap/],
      [(L) => { wire(L, "ok", "ground").from.column = "j"; }, /along the gap and none pressed, GND and A4 are joined/],
      [(L) => { wire(L, "back", "ground").from = { ...wire(L, "ok", "ground").from }; }, /Back ground wire and OK ground wire both use Breadboard 1, row 24, a/],
      [(L) => { wire(L, "home", "pin").from.column = "f"; }, /under the board/],
      [(L) => { Object.assign(wire(L, "back", "pin").to, { row: 62 }); }, /Back pin wire spans \d+ mm/],
    ];
    for (const [change, expected] of cases) {
      const errors = errorsAfter(change);
      assert.ok(errors.some((e) => expected.test(e)), `${expected}: ${errors.join("; ")}`);
    }
  });

  it("says when the buttons do not fit", () => {
    const k = keymap();
    for (let n = 0; n < 4; n++) k.buttons.push({ ...k.buttons[0], id: `extra${n}`, name: `Extra ${n}` });
    const L = breadboardLayout(k, board);
    assert.match(L.errors.join("; "), /Extra \d: no room left on Breadboard 1/);
  });

  it("has a drawing and tables that are up to date", () => {
    const text = readFileSync(join(ROOT, "hardware", "breadboard.md"), "utf8").replace(/\r\n/g, "\n");
    assert.equal(fillGenerated(text, keymap(), board, BREADBOARD_GENERATED, "breadboard.md"), text);
    const svg = readFileSync(join(ROOT, "hardware", "breadboard.svg"), "utf8").replace(/\r\n/g, "\n");
    assert.equal(breadboardSvg(fresh()), svg);
    assert.match(svg, /<title id="title">/);
  });
});

describe("ESP32 dev board", () => {
  const devBoard = () => structuredClone(loadDevBoard());
  const errorsWith = (change) => {
    const d = devBoard();
    change(d);
    return checkDevBoard(keymap(), d);
  };
  const fresh = () => {
    const d = loadDevBoard();
    const k = devBoardKeymap(keymap(), d);
    return { layout: breadboardLayout(k, d, DEV_BOARD_LAYOUT), keymap: k, board: d };
  };

  it("gives every button a pin with a pull-up that the chip does not need", () => {
    assert.deepEqual(checkDevBoard(keymap(), devBoard()), []);
    const pins = boardPins(devBoard());
    const gpios = Object.values(devBoard().buttons).map((label) => pins.get(label).gpio).sort((a, b) => a - b);
    assert.deepEqual(gpios, [4, 13, 14, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33]);
  });

  it("refuses a pin that is missing, used twice, reserved, input only or not a GPIO", () => {
    const cases = [
      [(d) => { d.buttons.up = "D99"; }, /Up: the dev board has no pin printed D99/],
      [(d) => { d.buttons.down = "D13"; }, /Down and Up both use GPIO 13|Up and Down both use GPIO 13/],
      [(d) => { d.buttons.ok = "D2"; }, /OK: GPIO 2 \(D2\) is left alone: read while the chip starts/],
      [(d) => { d.buttons.ok = "TX0"; }, /OK: GPIO 1 \(TX0\) is left alone: TX0/],
      [(d) => { d.buttons.back = "VP"; }, /Back: GPIO 36 \(VP\) is input only, with no pull-up/],
      [(d) => { d.buttons.home = "VIN"; }, /Home: VIN on the dev board is not a GPIO pin/],
      [(d) => { delete d.buttons.mouse; }, /Mouse: the dev board's pin table has no pin for it/],
      [(d) => { d.buttons.extra = "D5"; }, /pin table has "extra", which keymap.json does not/],
      [(d) => { d.reservedPins[0].source = "nowhere"; }, /names the source "nowhere"/],
    ];
    for (const [change, expected] of cases) {
      const errors = errorsWith(change);
      assert.ok(errors.some((e) => expected.test(e)), `${expected}: ${errors.join("; ")}`);
    }
  });

  it("keeps the names and keys of keymap.json, with its own pins and no wake", () => {
    const { keymap: k } = fresh();
    const shipped = keymap();
    assert.deepEqual(k.buttons.map((b) => [b.id, b.name, b.key]), shipped.buttons.map((b) => [b.id, b.name, b.key]));
    assert.ok(k.buttons.every((b) => b.wake === false));
    assert.equal(k.buttons.find((b) => b.id === "home").label, "D32");
    assert.throws(() => devBoardKeymap(shipped, { ...devBoard(), buttons: { ...devBoard().buttons, ok: "D2" } }), /esp32-devkit-v1.json is not valid/);
  });

  it("places all 15 buttons on two breadboards with no problems", () => {
    const { layout, keymap: k } = fresh();
    assert.equal(layout.buttons.length, 15);
    assert.deepEqual(checkBreadboard(layout, k), []);
    assert.ok(layout.wires.every((w) => wireLengthMm(w) <= MAX_WIRE_MM));
    assert.deepEqual(layout.buttons.filter((b) => b.breadboard === 0).map((b) => b.id), ["mouse", "bookmark", "preset1", "preset2", "preset3", "playPause", "close", "minimize"]);
  });

  // ELEGOO's wiki drawing esp32_devkit_pinout.png, the board file's rowSides source, shows
  // the board from above with its USB socket at the bottom: VIN bottom left, 3V3 bottom
  // right. Turned so the USB end is towards row 1, the 3V3 row is on the left.
  it("has its 3V3 row left of its VIN row with the USB end towards row 1", () => {
    const { layout, board: d } = fresh();
    assert.match(d.sources.rowSides, /esp32_devkit_pinout\.png/);
    const hole = (signal) => layout.board.pins.find((p) => p.signal === signal).hole;
    assert.ok(layout.board.top < hole("3V3").row && hole("3V3").row < hole("D23").row, "the USB end is towards row 1");
    assert.deepEqual([hole("3V3"), hole("VIN")].map((h) => `${h.row}${h.column}`), ["5b", "5i"]);
    assert.deepEqual([hole("D23"), hole("EN")].map((h) => `${h.row}${h.column}`), ["19b", "19i"]);
    // The mirror image, with the VIN row on the left, does not fit the layout.
    const mirrored = devBoard();
    [mirrored.headers.vin.y, mirrored.headers["3v3"].y] = [mirrored.headers["3v3"].y, mirrored.headers.vin.y];
    const L = breadboardLayout(devBoardKeymap(keymap(), mirrored), mirrored, DEV_BOARD_LAYOUT);
    assert.match(L.errors.join("; "), /vin pin row does not land on a column of holes/);
  });

  it("takes the board's ground from the side the buttons' ground rail is on", () => {
    const { layout, keymap: k } = fresh();
    const ground = layout.wires.find((w) => w.kind === "board-ground");
    assert.deepEqual(ground, { kind: "board-ground", from: { breadboard: 1, row: 6, column: "a" }, to: { breadboard: 1, row: 6, rail: "left-ground" } });
    // The GND pin of the other row is beside the right rail, which nothing else uses.
    ground.from.column = "j";
    ground.to.rail = "right-ground";
    const errors = checkBreadboard(layout, k);
    assert.ok(errors.some((e) => /pressing Up joins D13 instead of D13 and GND/.test(e)), errors.join("; "));
  });

  it("catches a pin wire in the wrong row beside the board", () => {
    const { layout, keymap: k } = fresh();
    layout.wires.find((w) => w.button === "minimize" && w.kind === "pin").from.row += 1;
    const errors = checkBreadboard(layout, k);
    assert.ok(errors.some((e) => /pressing Minimize joins D4 instead of D4 and GND/.test(e)), errors.join("; "));
    assert.ok(errors.some((e) => /Minimize pin wire and Close pin wire both use Breadboard 2, row 10, a/.test(e)), errors.join("; "));
  });

  it("says when the board leaves no free hole beside a row", () => {
    const d = devBoard();
    d.headers.vin.y += 2.54;
    d.outline.width += 2.54;
    const L = breadboardLayout(devBoardKeymap(keymap(), d), d, DEV_BOARD_LAYOUT);
    assert.match(L.errors.join("; "), /no free hole beside its vin pin row/);
  });

  it("has a drawing and tables that are up to date", () => {
    const { layout, keymap: k, board: d } = fresh();
    const text = readFileSync(join(ROOT, "hardware", "breadboard-dev-board.md"), "utf8").replace(/\r\n/g, "\n");
    assert.equal(fillGenerated(text, k, d, DEV_BREADBOARD_GENERATED, "breadboard-dev-board.md"), text);
    assert.match(text, /`3V3` row in `b`, rows 5 to 19\. `VIN` row in `i`, rows 5 to 19/);
    const svg = readFileSync(join(ROOT, "hardware", "breadboard-dev-board.svg"), "utf8").replace(/\r\n/g, "\n");
    assert.equal(breadboardSvg(layout), svg);
    assert.match(svg, /ESP32 dev board/);
  });
});

describe("breadboard mockup", () => {
  const picture = (layout) => {
    const art = loadArt(layout.profile);
    return { layout, art, scene: mockupScene(layout, art) };
  };
  const feather = () => picture(breadboardLayout(keymap(), board));
  const dev = () => {
    const d = loadDevBoard();
    return picture(breadboardLayout(devBoardKeymap(keymap(), d), d, DEV_BOARD_LAYOUT));
  };
  const problems = (scene) => checkMockup(scene).join("; ");

  it("looks up 830 holes from the breadboard art, and says when one is missing", () => {
    const { layout, art } = feather();
    const holes = readHoles(art.breadboard);
    assert.deepEqual(holes.errors, []);
    assert.equal(Object.values(holes.columns).flat().length, 630);
    assert.deepEqual(Object.keys(holes.rails).sort(), ["left-ground", "left-power", "right-ground", "right-power"]);
    assert.equal(Object.values(holes.rails).flatMap((rail) => Object.keys(rail)).length, 200);
    // The art's grid is not square, and the - rail is the inner one on the left and the
    // outer one on the right.
    assert.ok(holes.pitch.x > holes.pitch.y * 1.2);
    assert.ok(holes.rails["left-ground"][3][0] > holes.rails["left-power"][3][0]);
    assert.ok(holes.rails["right-ground"][3][0] > holes.rails["right-power"][3][0]);
    assert.equal(holes.rails["left-ground"][8], undefined);

    let gone = false;
    const broken = art.breadboard.replace(/<rect\b[^>]*\swidth="2\.15"[^>]*>/g, (tag) => (gone ? tag : ((gone = true), "")));
    assert.match(readHoles(broken).errors.join("; "), /has 829 holes/);
    assert.match(problems(mockupScene(layout, { ...art, breadboard: broken })), /has 829 holes/);
    assert.match(readHoles(art.breadboard.replace(/id="Negative_Column"/, 'id="Column"')).errors.join("; "), /does not mark one - rail on its right side/);
  });

  it("puts every pin of both boards on its hole, and catches one that misses", () => {
    for (const { scene, art } of [feather(), dev()]) {
      assert.deepEqual(checkMockup(scene), []);
      assert.deepEqual(checkPicture(mockupSvg(scene, art)), []);
      assert.equal(scene.buttons.length, 15);
      assert.equal(scene.wires.length, 32);
    }
    const { scene } = dev();
    assert.equal(scene.board.pins[0].printed, "3V3");
    assert.ok(scene.board.pins[0].at[0] < scene.board.pins.at(-1).at[0], "the 3V3 row is drawn left of the VIN row");
    scene.board.pins[0].at[0] += HALF_HOLE + 0.1;
    assert.match(problems(scene), /board pin 3V3 is drawn 1\.\d\d from its hole, more than half a hole/);
  });

  it("says when a board's art does not fit its holes", () => {
    const { layout, art } = dev();
    const narrow = mockupScene(layout, { ...art, board: art.board.replaceAll('cx="70.93"', 'cx="60.93"') });
    assert.match(problems(narrow), /scaled 32% more one way than the other to fit its holes, more than 15%/);
    const short = mockupScene(layout, { ...art, board: art.board.replace(/<circle\b[^>]*\scx="3\.88"[^>]*\sr="2\.32"[^>]*>/, "") });
    assert.match(problems(short), /the board's art has pin rows of 15 and 14, and the board has 15 and 15/);
  });

  it("cuts the art of a button whose legs miss their rows, and keeps the art of one that fits", () => {
    assert.ok(feather().scene.buttons.every((b) => b.clipped));
    assert.ok(dev().scene.buttons.every((b) => !b.clipped));
  });

  it("catches a wire end off its hole, in a + rail, or in a hole another wire uses", () => {
    const { scene, art } = feather();
    const holes = readHoles(art.breadboard);
    const ground = scene.wires.find((w) => w.name === "Mouse ground wire");
    assert.ok(scene.groundHoles.has(ground.to.join(",")));
    // A rail has no hole beside row 63, so the link ends beside row 61.
    const link = scene.wires.find((w) => w.name === "link wire");
    assert.ok(Math.abs(link.to[1] - scene.top - holes.rails["left-ground"][61][1]) < 0.01);

    const off = structuredClone(scene);
    off.wires[0].from[0] += 0.5;
    assert.match(problems(off), /pin wire starts off a hole/);
    const plus = structuredClone(scene);
    const moved = plus.wires.find((w) => w.name === "Mouse ground wire");
    moved.to[0] = Math.round((moved.to[0] + holes.rails["left-power"][3][0] - holes.rails["left-ground"][3][0]) * 100) / 100;
    assert.deepEqual(checkMockup(plus), [`Mouse ground wire ends in a rail the art does not mark -, at ${moved.to.join(",")}`]);
    const shared = structuredClone(scene);
    shared.wires[1].from = [...shared.wires[0].from];
    assert.match(problems(shared), /wire and .* wire share the hole at/);
  });

  it("catches a free hole under the board's art, and parts drawn over each other", () => {
    const { scene } = dev();
    const wide = structuredClone(scene);
    wide.board.box.left -= 10;
    assert.match(problems(wide), /board-ground wire starts in a hole under the board's art/);
    const stacked = structuredClone(scene);
    stacked.buttons[1].box = { ...stacked.buttons[0].box };
    assert.match(problems(stacked), /the \w+ button and the \w+ button are drawn over each other/);
    const onBoard = structuredClone(scene);
    onBoard.buttons[0].box = { ...onBoard.board.box };
    assert.match(problems(onBoard), /the board and the \w+ button are drawn over each other/);
  });

  it("catches a picture that names something it does not hold, or reaches outside itself", () => {
    const { scene, art } = feather();
    const svg = mockupSvg(scene, art);
    assert.match(checkPicture(svg.replace('id="desc"', 'id="title"')).join("; "), /the id title is there more than once/);
    assert.match(checkPicture(svg.replace('href="#art-button"', 'href="#art-knob"')).join("; "), /href="#art-knob" names an id that is not there/);
    assert.match(checkPicture(svg.replace("url(#button-", "url(#knob-")).join("; "), /url\(#knob-[\w-]+\) names an id that is not there/);
    assert.match(checkPicture(svg.replace("</svg>", "<script>1</script></svg>")).join("; "), /has a script/);
    assert.match(checkPicture(svg.replace("</svg>", '<image href="data:image/png;base64,AA=="/></svg>')).join("; "), /base64 data; the picture names an address outside itself/);
  });

  it("has both pictures up to date, and they change when a button moves to another pin", () => {
    for (const { layout, scene, art } of [feather(), dev()]) {
      const svg = readFileSync(mockupPath(layout.profile), "utf8").replace(/\r\n/g, "\n");
      assert.equal(mockupSvg(scene, art), svg);
    }
    const k = keymap();
    Object.assign(k.buttons.find((b) => b.id === "mouse"), { pin: 35, label: "MOSI" });
    const { layout, scene, art } = picture(breadboardLayout(k, board));
    assert.notEqual(mockupSvg(scene, art), readFileSync(mockupPath(layout.profile), "utf8").replace(/\r\n/g, "\n"));
  });

  it("patches the dev board's wrong pin name only on the export it was measured on", () => {
    const { layout, scene, art } = dev();
    assert.equal(scene.board.patch.text, "D25");
    assert.match(mockupSvg(scene, art), /<text class="patch"[^>]*>D25<\/text>/);
    const again = mockupScene(layout, { ...art, board: art.board.replace("</svg>", "<!-- exported again --></svg>") });
    assert.equal(again.board.patch, undefined);
    assert.deepEqual(checkMockup(again), []);
    assert.equal(feather().scene.board.patch, undefined);
  });
});

describe("preview images", () => {
  it("are valid PNG files", () => {
    const png = encodePng(2, 1, Buffer.from([255, 0, 0, 0, 0, 255]));
    assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(png.readUInt32BE(16), 2);
    const shaded = renderPng([[[0, 0, 0], [10, 0, 0], [0, 10, 0]]], { width: 64 });
    assert.equal(shaded.readUInt32BE(16), 64);
  });
});
