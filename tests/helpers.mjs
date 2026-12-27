// Shared helpers for the tests in this folder.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KEYMAP_PATH, ROOT, readJson } from "../tools/lib/config.mjs";

// A fresh, editable copy of the shipped key map.
export function keymapCopy() {
  return structuredClone(readJson(KEYMAP_PATH));
}

export function button(keymap, id) {
  return keymap.buttons.find((b) => b.id === id);
}

// Runs fn(dir) with a temporary folder that is removed afterwards.
export function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), "quickcast-test-"));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function writeJson(path, data) {
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
}

// Runs a script from tools/ and returns { status, stdout, stderr }.
export function runTool(script, args = []) {
  const result = spawnSync(process.execPath, [join(ROOT, "tools", script), ...args], { cwd: ROOT, encoding: "utf8" });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}
