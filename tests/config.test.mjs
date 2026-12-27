import assert from "node:assert/strict";
import { copyFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  EXAMPLES_DIR,
  PERSONAL_FILES,
  PROGRAMS_PATH,
  readJson,
  validateApps,
  validateBookmarks,
  validatePersonalFolder,
  validatePresets,
  validatePrograms,
  validateSettings,
} from "../tools/lib/config.mjs";
import { keymapCopy, runTool, withTempDir } from "./helpers.mjs";

const example = (name) => structuredClone(readJson(join(EXAMPLES_DIR, `${name}.json`)));

describe("programs.json", () => {
  const keymap = keymapCopy();

  it("is valid against the key map", () => {
    assert.deepEqual(validatePrograms(readJson(PROGRAMS_PATH), keymap), []);
  });

  it("checks Netflix before the plain browser block", () => {
    const ids = readJson(PROGRAMS_PATH).programs.map((p) => p.id);
    assert.ok(ids.indexOf("netflixVideo") < ids.indexOf("browser"));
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
