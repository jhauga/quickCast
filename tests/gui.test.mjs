import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";
import { DEMO_BLOCKS, DEMO_BUTTONS, DEMO_CUSTOM, demoPlaces } from "../laptop/gui/js/demo.js";
import { ACTION_GROUPS, ACTION_NAMES, LIKELY, slotText } from "../laptop/gui/js/actions.js";
import { LAYOUT } from "../laptop/gui/js/remote.js";
import { createKeyboard, keyRows, pressKey } from "../laptop/gui/js/keyboard.js";
import { QUICK_STREAMING, SETTING_KEYS, STEP_TYPES, cycleSetting, isTilePicture, normalizeState, stepText, streamRow } from "../laptop/gui/js/model.js";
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
    assert.equal(stepText({ do: "pauseWhenPlaying" }), "Pause when the video starts");
    assert.equal(stepText({ do: "pauseWhenPlaying", key: "Space", timeoutSeconds: 8 }), "Pause when the video starts, or else press Space");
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
    assert.deepEqual(routeButton(home, "hold", false), { kind: "host", action: "session.end" });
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

describe("the Buttons screen", () => {
  const schema = readJson(join(ROOT, "config", "schemas", "actions.schema.json"));

  it("names every action in plain words, once, in one group", () => {
    const all = ACTION_GROUPS.flatMap((group) => Object.keys(group.actions));
    assert.deepEqual([...all].sort(), [...schema.definitions.actionName.enum].sort());
    assert.equal(new Set(all).size, all.length);
    for (const name of Object.values(ACTION_NAMES)) assert.ok(name.length > 0 && name.length <= 60, name);
  });

  it("lists likely actions for each place that are real actions", () => {
    assert.deepEqual(Object.keys(LIKELY).sort(), ["browser", "everywhere", "video"]);
    for (const list of Object.values(LIKELY)) for (const action of list) assert.ok(action in ACTION_NAMES, action);
  });

  it("says what a slot does in words", () => {
    assert.equal(slotText("video.nextEpisode"), "Next episode");
    assert.equal(slotText("keys:Shift + Tab"), "Shift + Tab key");
    assert.equal(slotText("", "hold"), "No hold");
    assert.equal(slotText(""), "Nothing");
  });

  it("draws the remote as the case has it", async () => {
    const { GRID } = await import("../hardware/case/remote-case.mjs");
    assert.deepEqual(LAYOUT, GRID);
  });

  it("moves up and down to the nearest button, not the same place in the row", () => {
    const rows = [{ items: [{ x: 0 }, { x: 4 }] }, { items: [{ x: 0 }, { x: 2 }, { x: 4 }] }, { items: [{ x: 2 }] }];
    assert.deepEqual(move(rows, { row: 0, col: 1 }, "down"), { row: 1, col: 2 });
    assert.deepEqual(move(rows, { row: 1, col: 1 }, "down"), { row: 2, col: 0 });
    assert.deepEqual(move(rows, { row: 2, col: 0 }, "up"), { row: 1, col: 1 });
  });

  it("has the demo's copy of programs.json's blocks right", () => {
    const programs = readJson(join(ROOT, "config", "programs.json")).programs;
    const asScreen = (value) => (typeof value === "string" ? value : value.send ? `keys:${[...(value.modifiers ?? []).map((m) => m[0].toUpperCase() + m.slice(1)), value.send].join(" + ")}` : value);
    for (const [place, id] of [["video", "streamingVideo"], ["browser", "browser"]]) {
      const block = programs.find((p) => p.id === id).buttons;
      const expected = Object.fromEntries(
        Object.entries(block).map(([button, value]) => [button, value.press ? { press: asScreen(value.press), hold: asScreen(value.hold) } : { press: asScreen(value) }]),
      );
      assert.deepEqual(DEMO_BLOCKS[place], expected, place);
    }
  });

  it("works out the demo's places as the laptop does", () => {
    const [everywhere, video] = demoPlaces(DEMO_CUSTOM);
    const find = (place, id) => place.buttons.find((b) => b.id === id);
    assert.deepEqual(find(everywhere, "bookmark"), { id: "bookmark", press: "bookmark.save", hold: "window.restore", changed: ["hold"] });
    assert.equal(find(video, "bookmark").hold, "window.restore");
    assert.equal(find(video, "right").hold, "video.nextEpisode");
    const home = find(demoPlaces({ everywhere: { home: { press: "preset.1" } }, video: {}, browser: {} })[0], "home");
    assert.equal(home.press, "home");
  });
});

describe("Quick Streaming on the screen", () => {
  const streams = [
    { id: "w1001", service: "Example Video", title: "Example Show, Episode 2", minimized: true, picture: true },
    { id: "w1002", service: "Example Movies", title: "", minimized: false, picture: false },
  ];

  it("has no row while no streaming window is open", () => {
    assert.equal(streamRow([]), null);
    assert.deepEqual(normalizeState({}).streams, []);
  });

  it("has the heading, the paragraph and one tile per window, in the order sent", () => {
    const row = streamRow(streams, new Map([["w1001", "data:image/jpeg;base64,/9j/AAAA"]]));
    assert.equal(row.label, "Quick Streaming");
    assert.equal(row.note, "Current open streaming services.");
    assert.deepEqual(QUICK_STREAMING, { label: "Quick Streaming", note: "Current open streaming services." });
    assert.deepEqual(row.items.map((item) => item.key), ["stream-w1001", "stream-w1002"]);
  });

  it("shows the picture, or the service's letter when there is none, with the name and title", () => {
    const [withPicture, withoutPicture] = streamRow(streams, new Map([["w1001", "data:image/jpeg;base64,/9j/AAAA"]])).items;
    assert.equal(withPicture.picture, "data:image/jpeg;base64,/9j/AAAA");
    assert.equal(withPicture.label, "Example Video");
    assert.equal(withPicture.sub, "Example Show, Episode 2");
    assert.equal(withoutPicture.picture, "");
    assert.equal(withoutPicture.letter, "E");
    assert.equal(withoutPicture.sub, "Open");
  });

  it("takes only small JPEG or drawn pictures", () => {
    assert.ok(isTilePicture("data:image/jpeg;base64,/9j/AAAA"));
    assert.ok(isTilePicture("data:image/svg+xml,%3Csvg%3E"));
    assert.ok(!isTilePicture("https://www.example.com/picture.jpg"));
    assert.ok(!isTilePicture("javascript:alert(1)"));
    assert.ok(!isTilePicture(`data:image/jpeg;base64,${"A".repeat(200000)}`));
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
