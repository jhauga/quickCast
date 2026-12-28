import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import { DEMO_BUTTONS } from "../laptop/gui/js/demo.js";
import { createKeyboard, keyRows, pressKey } from "../laptop/gui/js/keyboard.js";
import { SETTING_KEYS, STEP_TYPES, cycleSetting, normalizeState, stepText } from "../laptop/gui/js/model.js";
import { clampFocus, firstFocus, itemAt, move } from "../laptop/gui/js/nav.js";
import { routeButton } from "../laptop/gui/js/routing.js";

const GUI_JS = join(ROOT, "laptop", "gui", "js");
const BRIDGE = readJson(join(ROOT, "laptop", "bridge-messages.json"));
const rows = (...lengths) => lengths.map((n) => ({ items: Array.from({ length: n }, (_, i) => ({ key: i })) }));

describe("moving the highlight", () => {
  it("starts on the first item of the first row with items", () => {
    assert.deepEqual(firstFocus(rows(0, 3, 2)), { row: 1, col: 0 });
  });

  it("stops at the edges instead of leaving the screen", () => {
    const grid = rows(3, 2);
    assert.deepEqual(move(grid, { row: 0, col: 0 }, "left"), { row: 0, col: 0 });
    assert.deepEqual(move(grid, { row: 0, col: 2 }, "right"), { row: 0, col: 2 });
    assert.deepEqual(move(grid, { row: 0, col: 1 }, "up"), { row: 0, col: 1 });
    assert.deepEqual(move(grid, { row: 1, col: 1 }, "down"), { row: 1, col: 1 });
  });

  it("skips empty rows and keeps the column where it can", () => {
    assert.deepEqual(move(rows(4, 0, 2), { row: 0, col: 3 }, "down"), { row: 2, col: 1 });
  });

  it("finds a real item after the items changed", () => {
    assert.deepEqual(clampFocus(rows(2, 1), { row: 5, col: 9 }), { row: 1, col: 0 });
    assert.deepEqual(clampFocus(rows(2, 0), { row: 1, col: 0 }), { row: 0, col: 0 });
    assert.equal(clampFocus(rows(0, 0), { row: 0, col: 0 }), null);
    assert.equal(itemAt(rows(1, 2), { row: 1, col: 1 }).key, 1);
  });
});

describe("on-screen keyboard", () => {
  it("types, deletes and clears", () => {
    let kb = createKeyboard({ value: "Ex" });
    kb = pressKey(kb, "a");
    kb = pressKey(kb, "space");
    assert.equal(kb.value, "Exa ");
    kb = pressKey(kb, "delete");
    assert.equal(kb.value, "Exa");
    assert.equal(pressKey(kb, "clear").value, "");
  });

  it("types a quote mark", () => {
    const kb = pressKey(createKeyboard({ value: "55" }), '"');
    assert.equal(kb.value, '55"');
    assert.ok(keyRows("text").flat().includes('"'));
  });

  it("switches case with Shift", () => {
    const kb = pressKey(createKeyboard(), "shift");
    assert.ok(kb.upper);
    assert.ok(keyRows("text", true).flat().includes("Q"));
  });

  it("stops at the length limit", () => {
    const kb = pressKey(createKeyboard({ value: "abc", maxLength: 3 }), "d");
    assert.equal(kb.value, "abc");
    assert.match(kb.error, /At most 3/);
  });

  it("will not finish with nothing typed, or a bad address", () => {
    assert.equal(pressKey(createKeyboard({ value: "  " }), "done").done, false);
    assert.equal(pressKey(createKeyboard({ value: "file:///c:/x", mode: "url" }), "done").done, false);
    assert.equal(pressKey(createKeyboard({ value: "https://example.com/", mode: "url" }), "done").done, true);
  });

  it("has rows of the same length at every case, so the highlight never jumps", () => {
    assert.deepEqual(keyRows("text", false).map((r) => r.length), keyRows("text", true).map((r) => r.length));
  });
});

describe("settings on the screen", () => {
  it("cycle through their values both ways", () => {
    assert.equal(cycleSetting("displayMode", "automatic", 1), "castOnly");
    assert.equal(cycleSetting("displayMode", "automatic", -1), "hdmiOnly");
    assert.equal(cycleSetting("testMode", false, 1), true);
    assert.equal(cycleSetting("homeHoldMs", 2500, 1), 1500);
  });

  it("are the ones the host accepts", () => {
    assert.deepEqual([...SETTING_KEYS].sort(), [...BRIDGE.settingKeys].sort());
  });
});

describe("presets on the screen", () => {
  it("offer exactly the steps the host allows", () => {
    const schema = readJson(join(ROOT, "config", "schemas", "presets.schema.json"));
    const allowed = schema.definitions.step.oneOf.flatMap((branch) => branch.properties.do.const ?? branch.properties.do.enum);
    assert.deepEqual([...new Set(STEP_TYPES.map((t) => t.do))].sort(), [...allowed].sort());
  });

  it("describe steps in plain words", () => {
    const state = { apps: [{ id: "netflix", name: "Netflix" }], bookmarks: [] };
    assert.equal(stepText({ do: "openApp", app: "netflix" }, state), "Open Netflix");
    assert.equal(stepText({ do: "pressKey", key: "Tab", modifiers: ["shift"] }), "Press Shift + Tab");
    assert.equal(stepText({ do: "fullScreen", key: "f" }), "Full screen, pressing f");
    assert.equal(stepText({ do: "fullScreen" }), "Full screen");
    assert.equal(stepText({ do: "toggleFullScreen", key: "f" }), "Full screen on or off, pressing f");
    assert.equal(stepText({ do: "toggleFullScreen" }), "Full screen on or off");
    assert.equal(stepText({ do: "runBookmarklet" }), "Run the bookmarklet");
    assert.equal(stepText({ do: "runBookmarklet", filterBadge: true }), "Run the filter bookmarklet");
    assert.equal(stepText({ do: "savePlayBookmark" }), "Save the page as the play bookmark");
  });
});

describe("buttons on the screen", () => {
  const keymap = readJson(KEYMAP_PATH);

  it("match keymap.json in the demo copy", () => {
    const expected = keymap.buttons.map((b) => ({ id: b.id, name: b.name, key: b.key, press: b.action.press, ...(b.action.hold ? { hold: b.action.hold } : {}) }));
    assert.deepEqual(DEMO_BUTTONS, expected);
  });

  it("route the same way as the host inside quickCast", () => {
    const home = DEMO_BUTTONS.find((b) => b.id === "home");
    assert.deepEqual(routeButton(DEMO_BUTTONS[0], "press", false), { kind: "nav", action: "move.up" });
    assert.deepEqual(routeButton(home, "press", false), { kind: "host", action: "home" });
    assert.deepEqual(routeButton(home, "hold", false), { kind: "host", action: "tv.disconnect" });
    assert.deepEqual(routeButton(DEMO_BUTTONS[0], "press", true), { kind: "mouse", action: "move" });
    assert.deepEqual(routeButton(home, "press", true), { kind: "host", action: "home" });
  });

  it("normalize a partial state from the host", () => {
    const state = normalizeState({ tv: { cast: true } });
    assert.equal(state.tv.cast, true);
    assert.equal(state.settings.displayMode, "automatic");
    assert.deepEqual(state.bookmarks, []);
  });
});

describe("messages from the screen", () => {
  it("only use types the host allows", () => {
    const sent = new Set();
    for (const file of readdirSync(GUI_JS)) {
      const text = readFileSync(join(GUI_JS, file), "utf8");
      for (const match of text.matchAll(/send\(\{ type: (?:"(\w+)"|[^,}]*\? "(\w+)" : "(\w+)")/g)) {
        for (const type of match.slice(1)) if (type) sent.add(type);
      }
    }
    assert.ok(sent.size >= 15, `found only ${sent.size} message types`);
    for (const type of sent) assert.ok(type in BRIDGE.messages, `${type} is not in bridge-messages.json`);
  });

  it("load only from the page's own folder", () => {
    const html = readFileSync(join(ROOT, "laptop", "gui", "index.html"), "utf8");
    assert.match(html, /default-src 'self'/);
    assert.match(html, /connect-src 'none'/);
    assert.doesNotMatch(html, /https?:\/\//);
  });
});
