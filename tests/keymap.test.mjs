import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { validateKeymap } from "../tools/lib/config.mjs";
import { button, keymapCopy, runTool, withTempDir, writeJson } from "./helpers.mjs";

// The table in PLAN.md section 5.
const PLAN_TABLE = [
  ["Up", "F13", 18, "A0", true],
  ["Down", "F14", 17, "A1", true],
  ["Left", "F15", 16, "A2", true],
  ["Right", "F16", 15, "A3", true],
  ["OK", "F17", 14, "A4", true],
  ["Back", "F18", 8, "A5", true],
  ["Home", "F19", 5, "D5", true],
  ["Mouse", "F20", 36, "SCK", false],
  ["Bookmark", "F21", 6, "D6", true],
  ["Preset 1", "F22", 9, "D9", true],
  ["Preset 2", "F23", 10, "D10", true],
  ["Preset 3", "F24", 11, "D11", true],
  ["Play/Pause", "Media_Play_Pause", 12, "D12", true],
  ["Close", "Browser_Stop", 38, "RX", false],
  ["Minimize", "Pause", 39, "TX", false],
];

describe("shipped key map", () => {
  const keymap = keymapCopy();

  it("is valid", () => {
    assert.deepEqual(validateKeymap(keymap), []);
  });

  it("matches the table in PLAN.md section 5", () => {
    const actual = keymap.buttons.map((b) => [b.name, b.key, b.pin, b.label, b.wake]);
    assert.deepEqual(actual, PLAN_TABLE);
  });

  it("has 12 buttons that wake the remote", () => {
    assert.equal(keymap.buttons.filter((b) => b.wake).length, 12);
  });

  it("disconnects when Home is held", () => {
    assert.deepEqual(button(keymap, "home").action, { press: "home", hold: "session.end" });
  });

  it("leaves GPIO 13 free for the red LED", () => {
    assert.ok(keymap.buttons.every((b) => b.pin !== 13));
  });
});

describe("validateKeymap rejects", () => {
  it("a pin used twice", () => {
    const keymap = keymapCopy();
    button(keymap, "down").pin = 18;
    assert.ok(validateKeymap(keymap).some((e) => e.includes("GPIO 18 is used by more than one button")));
  });

  it("a key sent by two buttons", () => {
    const keymap = keymapCopy();
    button(keymap, "down").key = "F13";
    assert.ok(validateKeymap(keymap).some((e) => e.includes("key F13 is sent by more than one button")));
  });

  it("a button id used twice", () => {
    const keymap = keymapCopy();
    button(keymap, "down").id = "up";
    assert.ok(validateKeymap(keymap).some((e) => e.includes('button id "up" is used more than once')));
  });

  it("a pin label used twice", () => {
    const keymap = keymapCopy();
    button(keymap, "down").label = "A0";
    assert.ok(validateKeymap(keymap).some((e) => e.includes("pin label A0")));
  });

  it("a reserved pin", () => {
    const keymap = keymapCopy();
    button(keymap, "up").pin = 13;
    assert.ok(validateKeymap(keymap).some((e) => e.includes("GPIO 13, which is reserved")));
  });

  it("a wake button on a pin that cannot wake the board", () => {
    const keymap = keymapCopy();
    button(keymap, "mouse").wake = true;
    assert.ok(validateKeymap(keymap).some((e) => e.includes("GPIO 36 cannot wake it")));
  });

  it("a key the remote cannot send", () => {
    const keymap = keymapCopy();
    button(keymap, "up").key = "LWin";
    assert.ok(validateKeymap(keymap).some((e) => e.includes("/buttons/0/key must be equal to one of the allowed values")));
  });

  it("an unknown action", () => {
    const keymap = keymapCopy();
    button(keymap, "ok").action.press = "run.anything";
    assert.notDeepEqual(validateKeymap(keymap), []);
  });

  it("Home without the hold that ends the session", () => {
    const keymap = keymapCopy();
    delete button(keymap, "home").action.hold;
    assert.ok(validateKeymap(keymap).some((e) => e.includes('hold action "session.end"')));
  });

  it("Home with a hold that only disconnects", () => {
    const keymap = keymapCopy();
    button(keymap, "home").action.hold = "tv.disconnect";
    assert.ok(validateKeymap(keymap).some((e) => e.includes('hold action "session.end"')));
  });

  it("two Home buttons", () => {
    const keymap = keymapCopy();
    button(keymap, "back").action = { press: "home", hold: "session.end" };
    assert.ok(validateKeymap(keymap).some((e) => e.includes('exactly one button must have the press action "home"')));
  });

  it("a TV list or any other unknown setting", () => {
    const keymap = keymapCopy();
    keymap.tvs = [{ name: "Example TV" }];
    assert.ok(validateKeymap(keymap).some((e) => e.includes("must NOT have additional properties: tvs")));
  });
});

describe("validate-keymap.mjs", () => {
  it("passes the shipped key map", () => {
    const result = runTool("validate-keymap.mjs");
    assert.equal(result.status, 0, result.stderr);
  });

  it("fails on a duplicate pin", () => {
    withTempDir((dir) => {
      const keymap = keymapCopy();
      button(keymap, "left").pin = button(keymap, "right").pin;
      const path = join(dir, "keymap.json");
      writeJson(path, keymap);
      const result = runTool("validate-keymap.mjs", [path]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /GPIO 15 is used by more than one button/);
    });
  });

  it("fails on a duplicate key", () => {
    withTempDir((dir) => {
      const keymap = keymapCopy();
      button(keymap, "preset3").key = "F22";
      const path = join(dir, "keymap.json");
      writeJson(path, keymap);
      const result = runTool("validate-keymap.mjs", [path]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /key F22 is sent by more than one button/);
    });
  });

  it("fails on a missing file", () => {
    withTempDir((dir) => {
      const result = runTool("validate-keymap.mjs", [join(dir, "missing.json")]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /cannot read file/);
    });
  });

  it("fails on a damaged file", () => {
    withTempDir((dir) => {
      const path = join(dir, "keymap.json");
      writeFileSync(path, '{ "buttons": [');
      const result = runTool("validate-keymap.mjs", [path]);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /not valid JSON/);
    });
  });
});
