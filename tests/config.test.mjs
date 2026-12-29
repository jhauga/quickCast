import assert from "node:assert/strict";
import { copyFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  EXAMPLES_DIR,
  PERSONAL_FILES,
  PROGRAMS_PATH,
  SERVICES_PATH,
  readJson,
  validateApps,
  validateBookmarks,
  validateButtons,
  validatePersonalFolder,
  validatePresets,
  validatePrograms,
  validateServices,
  validateSettings,
} from "../tools/lib/config.mjs";
import { keymapCopy, runTool, withTempDir } from "./helpers.mjs";

const example = (name) => structuredClone(readJson(join(EXAMPLES_DIR, `${name}.json`)));

describe("programs.json", () => {
  const keymap = keymapCopy();

  it("is valid against the key map", () => {
    assert.deepEqual(validatePrograms(readJson(PROGRAMS_PATH), keymap), []);
  });

  it("checks the streaming video block before the plain browser block", () => {
    const ids = readJson(PROGRAMS_PATH).programs.map((p) => p.id);
    assert.ok(ids.includes("streamingVideo"));
    assert.ok(ids.indexOf("streamingVideo") < ids.indexOf("browser"));
  });

  it("names no streaming service: the video block matches any service's video", () => {
    const video = readJson(PROGRAMS_PATH).programs.find((p) => p.id === "streamingVideo");
    assert.deepEqual(video.match, { browser: true, video: true });
    for (const entry of Object.values(video.buttons)) {
      for (const action of typeof entry === "string" ? [entry] : [entry.press, entry.hold]) assert.match(action, /^video\./);
    }
  });

  it("holds Left and Right in a video for 2 seconds to change the episode", () => {
    const { buttons } = readJson(PROGRAMS_PATH).programs.find((p) => p.id === "streamingVideo");
    assert.deepEqual(buttons.left, { press: "video.jumpBack", hold: "video.previousEpisode", holdMs: 2000 });
    assert.deepEqual(buttons.right, { press: "video.jumpForward", hold: "video.nextEpisode", holdMs: 2000 });
  });

  it("goes full screen with Up and back to the normal window with Down, in a video", () => {
    const { buttons } = readJson(PROGRAMS_PATH).programs.find((p) => p.id === "streamingVideo");
    assert.equal(buttons.up, "video.fullScreen");
    assert.equal(buttons.down, "video.exitFullScreen");
  });

  it("rejects a hold shorter than 800 ms, which a late key release could fake", () => {
    const programs = readJson(PROGRAMS_PATH);
    programs.programs[0].buttons.left.holdMs = 600;
    assert.notDeepEqual(validatePrograms(programs, keymap), []);
  });

  it("rejects a hold with no press", () => {
    const programs = readJson(PROGRAMS_PATH);
    programs.programs[1].buttons.ok = { hold: "video.nextEpisode" };
    assert.notDeepEqual(validatePrograms(programs, keymap), []);
  });

  it("rejects a button the key map does not have", () => {
    const programs = readJson(PROGRAMS_PATH);
    programs.programs[0].buttons.jump = "select";
    assert.ok(validatePrograms(programs, keymap).some((e) => e.includes('no button with id "jump"')));
  });

  it("rejects changing Home per program", () => {
    const programs = readJson(PROGRAMS_PATH);
    programs.programs[1].buttons.home = "browser.back";
    assert.ok(validatePrograms(programs, keymap).some((e) => e.includes("Home cannot be changed per program")));
  });

  it("rejects the Windows key in a key press", () => {
    const programs = readJson(PROGRAMS_PATH);
    programs.programs[1].buttons.ok = { send: "r", modifiers: ["win"] };
    assert.notDeepEqual(validatePrograms(programs, keymap), []);
  });
});

describe("services.json", () => {
  const services = () => structuredClone(readJson(SERVICES_PATH));

  it("is valid", () => {
    assert.deepEqual(validateServices(readJson(SERVICES_PATH)), []);
  });

  it("gives every documented key the help page it came from and the day it was read", () => {
    for (const service of services().services) {
      for (const [action, key] of Object.entries(service.keys)) {
        assert.match(key.source, /^https:\/\//, `${service.id} ${action}`);
        assert.match(key.read, /^\d{4}-\d{2}-\d{2}$/, `${service.id} ${action}`);
      }
    }
  });

  it("rejects a key without its source", () => {
    const data = services();
    delete data.services[0].keys.playPause.source;
    assert.ok(validateServices(data).some((e) => e.includes("source")));
  });

  it("rejects a key without the day its source was read", () => {
    const data = services();
    delete data.services[0].keys.playPause.read;
    assert.notDeepEqual(validateServices(data), []);
  });

  it("rejects an action that is not one of the video actions", () => {
    const data = services();
    data.services[0].keys.skipIntro = { send: "s", source: "https://help.example.com/keys", read: "2026-01-01" };
    assert.notDeepEqual(validateServices(data), []);
  });

  it("rejects the Windows key", () => {
    const data = services();
    data.general.playPause = { send: "r", modifiers: ["win"] };
    assert.notDeepEqual(validateServices(data), []);
  });

  it("rejects a site that belongs to two services", () => {
    const data = services();
    data.services[1].hosts.push(data.services[0].hosts[0]);
    assert.ok(validateServices(data).some((e) => e.includes("belongs to both")));
  });

  it("rejects a home page or a video address on another site", () => {
    const data = services();
    data.services[0].home = "https://www.example.com/";
    data.services[0].video.push("https://video.example.com/watch/");
    const errors = validateServices(data);
    assert.ok(errors.some((e) => e.includes("home page is not on one of its hosts")));
    assert.ok(errors.some((e) => e.includes("video address https://video.example.com/watch/")));
  });

  it("gives no general key for changing the episode", () => {
    const { general } = services();
    assert.equal(general.nextEpisode, undefined);
    assert.equal(general.previousEpisode, undefined);
  });
});

describe("example files", () => {
  it("are all valid", () => {
    const result = validatePersonalFolder(EXAMPLES_DIR);
    assert.equal(result.checked.length, PERSONAL_FILES.length);
    assert.deepEqual(result.errors, []);
  });

  it("start with no TV noted", () => {
    assert.equal(example("settings").lastTv, null);
  });
});

describe("settings", () => {
  it("accept a TV name with a quote mark", () => {
    const settings = example("settings");
    settings.lastTv = { name: 'Example 55" TV', connectedAt: "2026-01-01T20:00:00Z" };
    assert.deepEqual(validateSettings(settings), []);
  });

  it("reject a TV list, brand or model", () => {
    for (const extra of [{ tvs: [] }, { tvBrand: "Example" }, { tvModel: "X100" }]) {
      assert.notDeepEqual(validateSettings({ ...example("settings"), ...extra }), [], JSON.stringify(extra));
    }
  });

  it("reject an unknown display mode", () => {
    assert.notDeepEqual(validateSettings({ ...example("settings"), displayMode: "both" }), []);
  });

  it("store a previous value so a change can be undone", () => {
    const settings = example("settings");
    settings.restore.lidActionPluggedIn = { previous: 1, changedAt: "2026-01-01T20:00:00Z" };
    assert.deepEqual(validateSettings(settings), []);
  });
});

describe("buttons changed on the Buttons screen", () => {
  const keymap = keymapCopy();
  const changes = (places) => ({ places });

  it("start with no change", () => {
    assert.deepEqual(example("buttons"), { places: { everywhere: {}, video: {}, browser: {} } });
    assert.deepEqual(validateButtons(example("buttons"), keymap), []);
  });

  it("accept a press, a hold, no hold and a hold time", () => {
    const data = changes({ everywhere: { bookmark: { hold: "window.restore" } }, video: { left: { hold: "none" }, right: { press: "video.nextEpisode", hold: "window.restore", holdMs: 1500 } } });
    assert.deepEqual(validateButtons(data, keymap), []);
  });

  it("refuse a change to Home's press, and allow one to its hold", () => {
    assert.ok(validateButtons(changes({ everywhere: { home: { press: "preset.1" } } }), keymap).some((e) => e.includes("cannot be changed")));
    assert.deepEqual(validateButtons(changes({ everywhere: { home: { hold: "tv.disconnect" } } }), keymap), []);
  });

  it("refuse an unknown button, place, action or field", () => {
    for (const places of [{ video: { jump: { press: "select" } } }, { kitchen: {} }, { video: { ok: { press: "runCommand" } } }, { video: { ok: { press: "select", repeat: 1 } } }, { video: { ok: {} } }]) {
      assert.notDeepEqual(validateButtons(changes(places), keymap), [], JSON.stringify(places));
    }
  });

  it("refuse a hold shorter than 800 ms", () => {
    assert.notDeepEqual(validateButtons(changes({ video: { ok: { hold: "none", holdMs: 500 } } }), keymap), []);
  });
});

describe("apps, bookmarks and presets", () => {
  it("reject a page that is not http or https", () => {
    const apps = example("apps");
    apps.apps[0].url = "file:///C:/Windows/System32/cmd.exe";
    assert.notDeepEqual(validateApps(apps), []);
    const bookmarks = example("bookmarks");
    bookmarks.bookmarks[0].url = "javascript:alert(1)";
    assert.notDeepEqual(validateBookmarks(bookmarks), []);
  });

  it("reject a program that is not an .exe file", () => {
    const apps = example("apps");
    apps.apps[2].path = "script.bat";
    assert.notDeepEqual(validateApps(apps), []);
  });

  it("reject a preset step that is not on the allowed list", () => {
    const presets = example("presets");
    presets.presets[0].steps.push({ do: "runCommand", command: "del *" });
    assert.notDeepEqual(validatePresets(presets), []);
  });

  it("reject a time limit over two minutes", () => {
    const presets = example("presets");
    presets.presets[0].steps[0].timeoutSeconds = 600;
    assert.notDeepEqual(validatePresets(presets), []);
  });

  it("reject a preset that opens an app not on the list", () => {
    const presets = example("presets");
    presets.presets[0].steps.push({ do: "openApp", app: "unknownApp" });
    const errors = validatePresets(presets, { apps: example("apps"), bookmarks: example("bookmarks") });
    assert.ok(errors.some((e) => e.includes('no app with id "unknownApp"')));
  });

  it("accept a step that pauses when the video starts, with a key to press if Windows reports nothing", () => {
    const presets = example("presets");
    presets.presets[0].steps.push({ do: "pauseWhenPlaying" }, { do: "pauseWhenPlaying", key: "Space", timeoutSeconds: 8 });
    assert.deepEqual(validatePresets(presets), []);
  });

  it("reject a pause step with modifiers or the Windows key", () => {
    for (const step of [{ do: "pauseWhenPlaying", key: "Space", modifiers: ["ctrl"] }, { do: "pauseWhenPlaying", key: "LWin" }]) {
      const presets = example("presets");
      presets.presets[0].steps.push(step);
      assert.notDeepEqual(validatePresets(presets), [], JSON.stringify(step));
    }
  });

  it("reject two presets on the same button", () => {
    const presets = example("presets");
    presets.presets[1].slot = 1;
    assert.ok(validatePresets(presets).some((e) => e.includes("slot 1 is used more than once")));
  });
});

describe("validate-config.mjs", () => {
  it("passes the shipped files", () => {
    const result = runTool("validate-config.mjs");
    assert.equal(result.status, 0, result.stderr);
  });

  it("reports a damaged personal file instead of skipping it", () => {
    withTempDir((dir) => {
      copyFileSync(join(EXAMPLES_DIR, "apps.json"), join(dir, "apps.json"));
      writeFileSync(join(dir, "presets.json"), '{ "presets": [');
      const result = validatePersonalFolder(dir);
      assert.equal(result.checked.length, 2);
      assert.ok(result.errors.some((e) => e.includes("presets.json: not valid JSON")));
    });
  });
});
