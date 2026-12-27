import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import { findCompiler, runHostTests } from "../tools/host-tests.mjs";

const ESP32 = join(ROOT, "esp32");
const read = (...parts) => readFileSync(join(ESP32, ...parts), "utf8");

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
    assert.ok(results.length >= 2, "keymap.h and remote_logic tests");
    for (const r of results) assert.ok(r.ok, `${r.file}\n${r.output}`);
  });
});
