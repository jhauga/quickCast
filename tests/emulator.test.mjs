import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { HID_USAGES, KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import { findCompiler } from "../tools/host-tests.mjs";
import { build, layoutHeader } from "../tools/emulator.mjs";

const compiler = findCompiler();
const keymap = readJson(KEYMAP_PATH);
const hex = (n) => `0x${n.toString(16).toUpperCase().padStart(2, "0")}`;
const pageName = (page) => (page === 0x07 ? "keyboard" : "consumer");
const keyOf = (button) => `${pageName(HID_USAGES[button.key].page)} ${hex(HID_USAGES[button.key].usage)}`;
const wakeMask = keymap.buttons.filter((b) => b.wake).reduce((mask, b) => mask | (1n << BigInt(b.pin)), 0n);

describe("emulated remote", { skip: !compiler && "no g++ or clang++ found" }, () => {
  let dir;
  let built;

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "quickcast-emulator-"));
    built = await build({ outDir: dir, force: true, compiler });
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  // Runs the emulated board on the step clock with these commands, and returns its
  // events without their times, the events with times, and how it ended.
  function run(commands, options = []) {
    const result = spawnSync(built.firmware, ["--clock", "step", ...options], { input: `${commands.join("\n")}\n`, encoding: "utf8", timeout: 30000 });
    const timed = result.stdout.trim().split(/\r?\n/).filter((line) => !/^\d+ mode /.test(line));
    return { events: timed.map((line) => line.replace(/^\d+ /, "")), timed, status: result.status, stderr: result.stderr };
  }

  it("builds the unchanged remote program, and the receiver beside it", () => {
    assert.deepEqual(built.errors, []);
    assert.ok(built.ok);
    assert.ok(existsSync(built.receiver), "quickcast-receiver was built");
  });

  it("starts the way the board does", () => {
    const { events, status } = run(["step 10"]);
    assert.equal(status, 0);
    assert.deepEqual(events.slice(0, 6), ["boot power", "write 21 0", "write 7 1", "i2c begin", "gauge max17048 found", 'ble begin "quickCast Remote" "quickCast"']);
  });

  it("sets every button's pin as an input with a pull-up", () => {
    const result = spawnSync(built.firmware, ["--clock", "step"], { input: "\n", encoding: "utf8", timeout: 30000 });
    for (const button of keymap.buttons) assert.match(result.stdout, new RegExp(`^\\d+ mode ${button.pin} input-pullup$`, "m"), button.name);
  });

  it("sends each button's key from keymap.json, pressed and released", () => {
    const commands = ["link 1", "step 10"];
    for (const button of keymap.buttons) commands.push(`pin ${button.pin} 0`, "step 25", `pin ${button.pin} 1`, "step 25");
    const keys = run(commands).events.filter((e) => e.startsWith("key "));
    const expected = keymap.buttons.flatMap((b) => [`key down ${keyOf(b)} sent`, `key up ${keyOf(b)} sent`]);
    assert.deepEqual(keys, expected);
  });

  it("counts a bouncing press once, and only after 20 ms", () => {
    const commands = ["link 1", "step 10", "pin 18 0", "step 3", "pin 18 1", "step 3", "pin 18 0", "step 19"];
    const early = run(commands).events.filter((e) => e.startsWith("key "));
    assert.deepEqual(early, []);
    const settled = run([...commands, "step 2"]).events.filter((e) => e.startsWith("key "));
    assert.deepEqual(settled, ["key down keyboard 0x68 sent"]);
  });

  it("sends nothing before the laptop connects, and releases everything when it drops", () => {
    const { events } = run(["step 10", "pin 18 0", "step 30", "link 1", "step 10", "pin 18 1", "step 30", "pin 17 0", "step 30", "link 0", "step 10"], ["--link", "0"]);
    const keys = events.filter((e) => e.startsWith("key ") || e.startsWith("paired"));
    assert.deepEqual(keys, ["paired 0", "paired 1", "key down keyboard 0x69 sent", "paired 0", "key release-all dropped"]);
  });

  it("does not press a button that is already held when it starts", () => {
    const { events } = run(["link 1", "step 30", "pin 18 1", "step 30"], ["--low", "18"]);
    assert.deepEqual(events.filter((e) => e.startsWith("key ")), []);
  });

  it("sleeps after 5 minutes without a press, with every wake button's pull-up on", () => {
    const { events, timed, status } = run(["link 1", "step 10", "pin 15 0", "step 30", "pin 15 1", "step 30", "step 301000"]);
    assert.equal(status, 3);
    const pullups = keymap.buttons.filter((b) => b.wake).map((b) => b.pin).sort((a, b) => a - b).join(",");
    assert.deepEqual(events.slice(-5), ["key release-all sent", "ble before-sleep", "write 21 0", "write 7 0", `sleep ext1 any-low mask=0x${wakeMask.toString(16).toUpperCase()} pullups=${pullups}`]);
    const released = Number(timed.find((line) => line.endsWith("key up keyboard 0x6B sent")).split(" ")[0]);
    const slept = Number(timed.find((line) => line.includes("key release-all")).split(" ")[0]);
    assert.ok(slept - released >= 300000 && slept - released < 300010, `slept ${slept - released} ms after the last release`);
  });

  it("stays awake while a button is held, and after a skip ahead it sleeps", () => {
    assert.equal(run(["link 1", "step 10", "pin 14 0", "step 400000"]).status, 0);
    const skipped = run(["link 1", "step 10", "skip 300000", "step 200"]);
    assert.equal(skipped.status, 3);
  });

  it("sends the key of the button that woke it, once the laptop connects", () => {
    const bookmark = keymap.buttons.find((b) => b.id === "bookmark");
    const { timed } = run(["link 1", "step 1200", "pin 6 1", "step 30"], ["--wake-mask", (1n << BigInt(bookmark.pin)).toString(16), "--low", String(bookmark.pin), "--connect-delay", "1000"]);
    assert.equal(timed[0], `0 boot ext1 mask=0x${(1n << BigInt(bookmark.pin)).toString(16).toUpperCase()}`);
    const tap = timed.find((line) => line.includes(" key "));
    assert.match(tap, new RegExp(`^(\\d+) key tap ${keyOf(bookmark)} sent$`));
    assert.ok(Number(tap.split(" ")[0]) >= 1000, "not before the connection");
    assert.equal(timed.filter((line) => line.includes(" key ")).length, 1, "the release that follows is not sent");
  });

  it("reports the battery from either monitor chip, every minute", () => {
    const max = run(["link 1", "step 10", "battery 42.4", "step 60000"], ["--battery", "77.6"]).events.filter((e) => e.startsWith("battery"));
    assert.deepEqual(max, ["battery 78", "battery 42"]);
    const lc = run(["link 1", "step 10"], ["--gauge", "lc709203f", "--battery", "100.7"]).events;
    assert.ok(lc.includes("gauge max17048 missing") && lc.includes("gauge lc709203f found") && lc.includes("gauge lc709203f pack 0x10"));
    assert.ok(lc.includes("battery 100"));
    for (const options of [["--gauge", "none"], ["--battery", "nan"]]) {
      assert.deepEqual(run(["link 1", "step 10"], options).events.filter((e) => e.startsWith("battery")), [], options.join(" "));
    }
  });

  it("refuses unknown options and reports unknown commands", () => {
    assert.equal(spawnSync(built.firmware, ["--colour", "red"], { encoding: "utf8", timeout: 10000 }).status, 2);
    assert.ok(run(["jump 3", "pin 99 0", "step 1"]).events.some((e) => e.startsWith("error unknown command: jump")));
  });

  it("on Windows, builds the on-screen remote with every button in its place on the case", { skip: process.platform !== "win32" && "the on-screen remote is for Windows" }, async () => {
    const { GRID } = await import("../hardware/case/remote-case.mjs");
    const list = spawnSync(built.remote, ["--list"], { encoding: "utf8", timeout: 10000 });
    assert.equal(list.status, 0);
    const lines = list.stdout.trim().split(/\r?\n/);
    assert.equal(lines.length, keymap.buttons.length);
    keymap.buttons.forEach((button, i) => {
      const row = GRID.findIndex((r) => r.includes(button.id));
      const col = GRID[row].indexOf(button.id);
      const vk = /^F(\d+)$/.test(button.key) ? 0x7c + Number(button.key.slice(1)) - 13 : { Media_Play_Pause: 0xb3, Volume_Up: 0xaf, Volume_Down: 0xae, Volume_Mute: 0xad, Pause: 0x13, Browser_Stop: 0xa9 }[button.key];
      assert.equal(lines[i], `${button.id} gpio=${button.pin} row=${row} col=${col} vk=${hex(vk)} key=${button.key} wake=${button.wake ? 1 : 0}`);
    });
  });
});

describe("emulator sources", () => {
  it("maps every key keymap.json allows to a Windows key", () => {
    const header = readFileSync(join(ROOT, "esp32", "emulator", "include", "hid_keys.h"), "utf8");
    for (const [name, { page, usage }] of Object.entries(HID_USAGES)) {
      if (page === 0x07 && name === "Pause") assert.match(header, /usage == 0x48\) \{\n    out = \{0x13, false, false, "Pause"\};/, name);
      else if (page === 0x07) assert.ok(usage >= 0x68 && usage <= 0x73, name);
      else assert.match(header, new RegExp(`case ${hex(usage)}: out = \\{0x[0-9A-F]{2}, true, false, "${name}"\\}`), name);
    }
  });

  it("writes the layout header from keymap.json and the case grid", () => {
    const grid = [["home", "up"], ["ok"]];
    const k = { buttons: keymap.buttons.filter((b) => ["home", "up", "ok"].includes(b.id)) };
    const text = layoutHeader(k, grid, { columnX: [-10, 10], rowFromTop: [0, 20] });
    assert.match(text, /constexpr int kButtonCount = 3;/);
    assert.match(text, /\{L"home", L"Home", L"\\u2302", L"F19", L"Press: open quickCast and connect\. Hold: close the browser and disconnect", 5, true, 0, 0, 0x07, 0x6E\},/);
    assert.match(text, /constexpr int kNeopixelPowerPin = 21;/);
    assert.throws(() => layoutHeader(k, [["home"]], { columnX: [0], rowFromTop: [0] }), /Up has no place/);
  });

  it("builds main.cpp itself, not a copy", () => {
    const tool = readFileSync(join(ROOT, "tools", "emulator.mjs"), "utf8");
    assert.match(tool, /join\(ROOT, "esp32", "src", "remote", "main\.cpp"\)/);
  });
});
