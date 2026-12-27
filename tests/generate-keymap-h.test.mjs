import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { HEADER_PATH } from "../tools/lib/config.mjs";
import { generateHeader } from "../tools/generate-keymap-h.mjs";
import { button, keymapCopy, runTool, withTempDir, writeJson } from "./helpers.mjs";

describe("generateHeader", () => {
  const header = generateHeader(keymapCopy());

  it("matches the committed esp32/include/keymap.h", () => {
    assert.equal(readFileSync(HEADER_PATH, "utf8").replace(/\r\n/g, "\n"), header);
  });

  it("lists all 15 buttons with pin, page and usage", () => {
    assert.match(header, /kButtonCount = 15;/);
    assert.match(header, /\{"up", "Up", 18, kPageKeyboard, 0x68, true\},/);
    assert.match(header, /\{"preset3", "Preset 3", 11, kPageKeyboard, 0x73, true\},/);
    assert.match(header, /\{"playPause", "Play\/Pause", 12, kPageConsumer, 0xCD, true\},/);
    assert.match(header, /\{"volumeDown", "Volume down", 39, kPageConsumer, 0xEA, false\},/);
  });

  it("sets one wake bit for each of the 12 wake pins", () => {
    const expected = [5, 6, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18].reduce((mask, pin) => mask | (1n << BigInt(pin)), 0n);
    const match = header.match(/kWakePinMask = (0x[0-9A-F]+)ULL;/);
    assert.ok(match);
    assert.equal(BigInt(match[1]), expected);
  });

  it("does not include actions, so changing one never needs reprogramming", () => {
    const keymap = keymapCopy();
    button(keymap, "preset1").action.press = "bookmark.save";
    button(keymap, "preset1").description = "Save the current page";
    assert.equal(generateHeader(keymap), header);
  });

  it("escapes quote marks in names", () => {
    const keymap = keymapCopy();
    button(keymap, "up").name = 'Up "1"';
    assert.match(generateHeader(keymap), /\{"up", "Up \\"1\\"", 18,/);
  });

  it("refuses an invalid key map", () => {
    const keymap = keymapCopy();
    button(keymap, "down").pin = 18;
    assert.throws(() => generateHeader(keymap), /GPIO 18 is used by more than one button/);
  });
});

describe("generate-keymap-h.mjs --check", () => {
  it("passes when the header is current", () => {
    const result = runTool("generate-keymap-h.mjs", ["--check"]);
    assert.equal(result.status, 0, result.stderr);
  });

  it("fails when the key map changed but the header did not", () => {
    withTempDir((dir) => {
      const keymapPath = join(dir, "keymap.json");
      const headerPath = join(dir, "keymap.h");
      const keymap = keymapCopy();
      writeJson(keymapPath, keymap);
      assert.equal(runTool("generate-keymap-h.mjs", ["--keymap", keymapPath, "--out", headerPath]).status, 0);
      assert.equal(runTool("generate-keymap-h.mjs", ["--check", "--keymap", keymapPath, "--out", headerPath]).status, 0);

      button(keymap, "mouse").pin = 37;
      writeJson(keymapPath, keymap);
      const stale = runTool("generate-keymap-h.mjs", ["--check", "--keymap", keymapPath, "--out", headerPath]);
      assert.equal(stale.status, 1);
      assert.match(stale.stderr, /out of date/);
    });
  });

  it("fails when the header is missing", () => {
    withTempDir((dir) => {
      const result = runTool("generate-keymap-h.mjs", ["--check", "--out", join(dir, "keymap.h")]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /missing/);
    });
  });

  it("accepts Windows line endings in the header", () => {
    withTempDir((dir) => {
      const headerPath = join(dir, "keymap.h");
      writeFileSync(headerPath, generateHeader(keymapCopy()).replace(/\n/g, "\r\n"));
      assert.equal(runTool("generate-keymap-h.mjs", ["--check", "--out", headerPath]).status, 0);
    });
  });
});
