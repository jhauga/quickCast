import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import { compilerEnv, findCompiler, runHostTests } from "../tools/host-tests.mjs";

const ESP32 = join(ROOT, "esp32");
const read = (...parts) => readFileSync(join(ESP32, ...parts), "utf8");

// The lines of a source file the compiler sees with QUICKCAST_DEV_BOARD defined or not.
// Only that name's #ifdef, #ifndef, #else and #endif are followed. Any other #if is kept
// with its lines, and its #endif is passed through.
function sourceFor(text, devBoard) {
  const out = [];
  const stack = [];
  for (const line of text.split("\n")) {
    const m = /^#\s*(ifdef|ifndef|if|else|endif)\b\s*(\S*)/.exec(line);
    const showing = stack.every((frame) => frame.on);
    if (m && (m[1] === "ifdef" || m[1] === "ifndef") && m[2] === "QUICKCAST_DEV_BOARD") {
      stack.push({ on: (m[1] === "ifdef") === devBoard, ours: true });
    } else if (m && m[1] === "if") {
      stack.push({ on: true, ours: false });
      if (showing) out.push(line);
    } else if (m && m[1] === "else" && stack.at(-1)?.ours) {
      stack.at(-1).on = !stack.at(-1).on;
    } else if (m && m[1] === "endif") {
      const frame = stack.pop();
      if (!frame?.ours && showing) out.push(line);
    } else if (showing) {
      out.push(line);
    }
  }
  return out.join("\n");
}

describe("firmware", () => {
  const ini = read("platformio.ini");
  const main = read("src", "remote", "main.cpp");

  it("pins every version", () => {
    assert.match(ini, /^platform = espressif32 @ 8\.0\.0$/m);
    assert.match(ini, /^board = adafruit_feather_esp32s3$/m);
    const deps = ini.slice(ini.indexOf("lib_deps =")).split("\n").slice(1).filter((line) => /^\s+\S/.test(line));
    assert.ok(deps.length >= 5, "five libraries");
    for (const dep of deps) assert.match(dep, /@ \d+\.\d+\.\d+$|#\d+\.\d+\.\d+$/, dep.trim());
    assert.match(ini, /NimBLE-Arduino @ 2\.5\.2/);
    assert.match(ini, /HijelHID_BLEKeyboard\.git#0\.6\.0/);
  });

  it("takes its pins and keys only from keymap.h", () => {
    assert.match(main, /#include "keymap\.h"/);
    for (const button of readJson(KEYMAP_PATH).buttons) {
      assert.doesNotMatch(main, new RegExp(`\\b(KEY_F\\d+|GPIO_NUM_${button.pin})\\b`), `${button.name} is hard-coded`);
    }
    assert.match(main, /kWakePinMask/);
  });

  it("calls itself quickCast Remote", () => {
    assert.match(main, /HijelHID_BLEKeyboard keyboard\("quickCast Remote"/);
  });

  it("releases every key before sleep and when the connection drops", () => {
    const sleep = main.slice(main.indexOf("void goToSleep()"));
    assert.match(sleep.slice(0, sleep.indexOf("esp_deep_sleep_start")), /releaseAllKeys\(\);\s*\n\s*keyboard\.beforeSleep\(\);/);
    assert.match(main, /if \(wasPaired && !paired\) releaseAllKeys\(\);/);
  });

  it("turns the NeoPixel and I2C power off before sleep", () => {
    const sleep = main.slice(main.indexOf("void goToSleep()"), main.indexOf("esp_deep_sleep_start"));
    assert.match(sleep, /digitalWrite\(NEOPIXEL_POWER, LOW\)/);
    assert.match(sleep, /digitalWrite\(I2C_POWER, LOW\)/);
    assert.match(sleep, /ESP_EXT1_WAKEUP_ANY_LOW/);
  });

  const compiler = findCompiler();
  it("passes its desktop tests", { skip: !compiler && "no g++ or clang++ on this computer" }, () => {
    const results = runHostTests(compiler);
    assert.ok(results.length >= 3, "the keymap.h, dev board and remote_logic tests");
    assert.ok(results.some((r) => r.file === "keymap_h_dev_board_test.cpp"), "the dev board's keymap.h test");
    for (const r of results) assert.ok(r.ok, `${r.file}\n${r.output}`);
  });
});

describe("firmware for the ESP32 dev board", () => {
  const ini = read("platformio.ini");
  const main = read("src", "remote", "main.cpp");
  const env = ini.slice(ini.indexOf("[env:dev-board]")).split(/\n(?=\[)/)[0];

  it("has its own environment on Espressif's ESP32 Dev Module", () => {
    assert.match(env, /^board = esp32dev$/m);
    assert.match(env, /^build_flags = -Wall -DQUICKCAST_DEV_BOARD$/m);
    assert.match(env, /^build_src_filter = \+<remote\/>$/m);
    assert.match(env, /NimBLE-Arduino @ 2\.5\.2/);
    assert.match(env, /HijelHID_BLEKeyboard\.git#0\.6\.0/);
    assert.doesNotMatch(env, /Adafruit/);
  });

  it("leaves out the battery monitor, the Feather's power switches and sleep", () => {
    const dev = sourceFor(main, true);
    for (const name of ["goToSleep", "esp_deep_sleep_start", "NEOPIXEL_POWER", "I2C_POWER", "Wire.begin", "reportBattery", "findGauge", "Adafruit"]) {
      assert.doesNotMatch(dev, new RegExp(name.replace(".", "\\.")), name);
    }
    assert.match(dev, /HijelHID_BLEKeyboard keyboard\("quickCast Remote"/);
    assert.match(dev, /if \(wasPaired && !paired\) releaseAllKeys\(\);/);
    assert.match(dev, /pinMode\(button\.pin, INPUT_PULLUP\);/);
  });

  it("keeps all of the Feather's program when built without it", () => {
    const feather = sourceFor(main, false);
    for (const name of ["goToSleep", "esp_deep_sleep_start", "NEOPIXEL_POWER", "I2C_POWER", "Wire.begin", "reportBattery", "findGauge"]) {
      assert.match(feather, new RegExp(name.replace(".", "\\.")), name);
    }
  });

  const compiler = findCompiler();
  it("compiles on a desktop computer against the emulator's stand-in headers", { skip: !compiler && "no g++ or clang++ on this computer" }, () => {
    const include = (...parts) => ["-I", join(ROOT, ...parts)];
    const args = ["-std=c++11", "-Wall", "-Wextra", "-Werror", "-fsyntax-only", "-DQUICKCAST_DEV_BOARD", ...include("esp32", "emulator", "include"), ...include("esp32", "include"), join(ESP32, "src", "remote", "main.cpp")];
    const result = spawnSync(compiler, args, { encoding: "utf8", env: compilerEnv(compiler) });
    assert.equal(result.status, 0, result.stderr);
  });
});
