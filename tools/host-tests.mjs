#!/usr/bin/env node
// Compiles and runs the C++ tests in tests/host/ on this computer, with g++ or clang++.
// Set CXX to choose a compiler. Prints "skipped" and succeeds when none is found.
// A test with stand-in headers of its own keeps them in tests/host/<name>/, beside
// <name>_test.cpp. That folder is searched before the shared include folders.
// Usage: node tools/host-tests.mjs
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Worked out here rather than imported, so this runs without npm install.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const TESTS = join(ROOT, "tests", "host");
const FLAGS = ["-std=c++11", "-Wall", "-Wextra", "-Werror", "-I", join(ROOT, "esp32", "include"), "-I", join(ROOT, "esp32", "emulator", "include")];

// The flags for one test file. Its own folder, if it has one, comes first, so a header
// there is found ahead of a header with the same name in a shared folder.
export function flagsFor(file) {
  const own = join(TESTS, file.replace(/_test\.cpp$/, ""));
  return existsSync(own) && statSync(own).isDirectory() ? ["-I", own, ...FLAGS] : FLAGS;
}

// PlatformIO's MinGW package, if it was installed for this repository or for the user.
const MINGW = ["toolchain-gccmingw32", "bin", "g++.exe"];
const PLATFORMIO_GPP = [
  join(ROOT, ".tmp", "platformio-core", "packages", ...MINGW),
  process.env.USERPROFILE && join(process.env.USERPROFILE, ".platformio", "packages", ...MINGW),
];

export function findCompiler() {
  const local = process.platform === "win32" ? PLATFORMIO_GPP.filter((path) => path && existsSync(path)) : [];
  const candidates = [process.env.CXX, "g++", "clang++", ...local].filter(Boolean);
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ["--version"], { stdio: "ignore" });
      return candidate;
    } catch {
      // Not installed: try the next one.
    }
  }
  return null;
}

// A compiler outside PATH needs its own folder on PATH, to compile and to run what it built.
export function compilerEnv(compiler) {
  return compiler.includes("\\") || compiler.includes("/") ? { ...process.env, PATH: dirname(compiler) + delimiter + process.env.PATH } : process.env;
}

export function runHostTests(compiler) {
  const out = mkdtempSync(join(tmpdir(), "quickcast-host-"));
  const results = [];
  const env = compilerEnv(compiler);
  try {
    for (const file of readdirSync(TESTS).filter((name) => name.endsWith("_test.cpp")).sort()) {
      const exe = join(out, file.replace(/\.cpp$/, process.platform === "win32" ? ".exe" : ""));
      const build = spawnSync(compiler, [...flagsFor(file), join(TESTS, file), "-o", exe], { encoding: "utf8", env });
      if (build.status !== 0 || !existsSync(exe)) {
        results.push({ file, ok: false, output: build.stderr || build.stdout });
        continue;
      }
      const run = spawnSync(exe, [], { encoding: "utf8", env });
      results.push({ file, ok: run.status === 0, output: run.stdout + run.stderr });
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
  return results;
}

function main() {
  const compiler = findCompiler();
  if (!compiler) {
    console.log("host tests: skipped, no g++ or clang++ found (set CXX to choose one)");
    return 0;
  }
  const results = runHostTests(compiler);
  for (const r of results) console.log(`${r.ok ? "ok" : "FAILED"} ${r.file}\n${r.output.trim()}`);
  return results.every((r) => r.ok) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
