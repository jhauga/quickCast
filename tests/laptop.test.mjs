import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, statSync, symlinkSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ROOT, readJson } from "../tools/lib/config.mjs";
import { CHECK_PAGE, CLI, buildCommand, check, checkArgs, run } from "../laptop/lib/to-explorer-lib.mjs";
import { withTempDir, writeJson } from "./helpers.mjs";

const VENDOR = join(ROOT, "laptop", "vendor");
const HELPER = join(ROOT, "laptop", "lib", "to-explorer-run.mjs");
const NO_CLI = !existsSync(CLI) && "to-explorer is not installed";

function filesUnder(folder, base = folder) {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? filesUnder(path, base) : [path.slice(base.length + 1).split("\\").join("/")];
  });
}

// Starts the helper as quickCast does: node <helper> <request.json> <result.json>.
function startHelper(helper, dir, request) {
  const requestPath = join(dir, "request.json");
  const resultPath = join(dir, "result.json");
  writeJson(requestPath, request);
  const child = spawnSync(process.execPath, [helper, requestPath, resultPath], { encoding: "utf8", timeout: 60000 });
  return { child, resultPath };
}

function browserConfig(dir) {
  const config = join(dir, "config.json");
  writeJson(config, { browser: { command: "example-browser.exe", args: [] }, runBinaries: [], allowExec: false });
  return config;
}

describe("to-explorer-run.mjs", () => {
  it("always passes --json and --no-exec", () => {
    const command = buildCommand({ config: "c.json", args: ["--chrome", "https://example.com/"] });
    assert.deepEqual(command.slice(0, 5), [CLI, "--json", "--no-exec", "--config", "c.json"]);
  });

  it("accepts web pages and programs only", () => {
    assert.equal(checkArgs(["--chrome", "https://example.com/a?b=1&c=\"d\""]), "");
    assert.equal(checkArgs(["C:/Example/Program.exe"]), "");
    assert.match(checkArgs(["--exec", "whoami"]), /flag not allowed/);
    assert.match(checkArgs(["--chrome", "javascript:alert(1)"]), /only http and https/);
    assert.match(checkArgs(["--chrome", "file:///C:/Windows/System32/cmd.exe"]), /only http and https/);
    assert.match(checkArgs(["notes.bat"]), /only programs/);
    assert.match(checkArgs([]), /no targets/);
  });

  it("plans opening a page in the configured browser (dry run)", { skip: NO_CLI }, () => {
    withTempDir((dir) => {
      const output = run({ config: browserConfig(dir), args: ["--chrome", "https://example.com/"], dryRun: true });
      assert.equal(output.ok, true, output.error);
      assert.equal(output.result.actions[0].command, "example-browser.exe");
      assert.equal(output.result.actions[0].target, "https://example.com/");
    });
  });

  it("refuses to run without its config file", () => {
    assert.match(run({ config: "missing.json", args: ["--chrome", "https://example.com/"] }).error, /config file is missing/);
  });

  it("writes a result when started as a script", { skip: NO_CLI }, () => {
    withTempDir((dir) => {
      const { child, resultPath } = startHelper(HELPER, dir, { config: browserConfig(dir), args: ["--chrome", "https://example.com/"], dryRun: true });
      assert.equal(child.status, 0, child.stderr);
      assert.equal(readJson(resultPath).ok, true);
    });
  });

  // A copy of quickCast laid out as the laptop has it, reached through a folder link: a
  // junction on Windows, a symlink elsewhere. The helper once ended there with no result.
  it("writes a result when quickCast is behind a folder link", { skip: NO_CLI }, () => {
    withTempDir((dir) => {
      const real = join(dir, "real");
      const link = join(dir, "link");
      mkdirSync(join(real, "laptop", "lib"), { recursive: true });
      for (const file of ["to-explorer-run.mjs", "to-explorer-lib.mjs"]) cpSync(join(ROOT, "laptop", "lib", file), join(real, "laptop", "lib", file));
      cpSync(join(ROOT, "node_modules", "to-explorer"), join(real, "node_modules", "to-explorer"), { recursive: true });
      symlinkSync(real, link, "junction");
      try {
        const helper = join(link, "laptop", "lib", "to-explorer-run.mjs");
        const { child, resultPath } = startHelper(helper, dir, { config: browserConfig(dir), args: ["--chrome", "https://example.com/watch/1"], dryRun: true });
        assert.equal(child.status, 0, child.stderr);
        assert.ok(existsSync(resultPath), "the helper ended without writing a result");
        const output = readJson(resultPath);
        assert.equal(output.ok, true, output.error);
        assert.equal(output.result.actions[0].target, "https://example.com/watch/1");

        const checked = spawnSync(process.execPath, [helper, "--check"], { encoding: "utf8", timeout: 60000 });
        assert.equal(checked.stdout.trim(), "ok", checked.stderr);
        assert.equal(checked.status, 0);
      } finally {
        // The link goes first, by itself, so removing the folder never reaches through it.
        if (process.platform === "win32") rmdirSync(link);
        else unlinkSync(link);
      }
    });
  });

  it("says why when a request is refused", () => {
    withTempDir((dir) => {
      const { child, resultPath } = startHelper(HELPER, dir, { config: browserConfig(dir), args: ["--exec", "whoami"], dryRun: true });
      assert.equal(child.status, 1);
      assert.match(readJson(resultPath).error, /flag not allowed/);
    });
  });

  it("answers usage, and writes nothing, without a request and a result path", () => {
    const child = spawnSync(process.execPath, [HELPER], { encoding: "utf8", timeout: 60000 });
    assert.equal(child.status, 2);
    assert.match(child.stderr, /usage: node to-explorer-run\.mjs/);
  });

  it("--check plans a page and opens nothing", { skip: NO_CLI }, () => {
    const output = check();
    assert.equal(output.ok, true, output.error);
    assert.equal(output.result.actions[0].target, CHECK_PAGE);
    const child = spawnSync(process.execPath, [HELPER, "--check"], { encoding: "utf8", timeout: 60000 });
    assert.equal(child.stdout, "ok\n");
    assert.equal(child.status, 0);
  });

  // The helper must run whenever Node starts it. A test of whether it is the started script
  // compares an address with links followed to a path as typed, and is false behind a link.
  it("has no test of whether it is the started script", () => {
    const source = readFileSync(HELPER, "utf8").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(source, /import\.meta\.url/);
    assert.doesNotMatch(source, /process\.argv\[1\]/);
    assert.match(source, /^process\.exitCode = main\(process\.argv\.slice\(2\)\);$/m);
  });
});

describe("vendored helpers", () => {
  const manifest = readJson(join(VENDOR, "vendor.json"));

  it("are unchanged since they were pinned", () => {
    for (const entry of manifest.files) {
      const hash = createHash("sha256").update(readFileSync(join(VENDOR, entry.file))).digest("hex");
      assert.equal(hash, entry.sha256, entry.file);
    }
  });

  it("are all listed, each with its license", () => {
    const listed = new Set(manifest.files.map((f) => f.file));
    for (const file of filesUnder(VENDOR)) {
      if (file === "README.md" || file === "vendor.json") continue;
      assert.ok(listed.has(file), `${file} is not in vendor.json`);
    }
    for (const entry of manifest.files) assert.ok(existsSync(join(VENDOR, entry.licenseFile)), entry.licenseFile);
  });
});

function findAutoHotkey() {
  const candidates = [
    process.env.AHK_PATH,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Programs", "AutoHotkey", "v2", "AutoHotkey64.exe"),
    "C:\\Program Files\\AutoHotkey\\v2\\AutoHotkey64.exe",
  ];
  return candidates.find((path) => path && existsSync(path)) ?? null;
}

describe("AutoHotkey host", () => {
  const ahk = findAutoHotkey();
  const skip = !ahk && "AutoHotkey v2 is not installed";
  // QUICKCAST_SELF_TEST=0 skips the two tests that show a window. QUICKCAST_SELF_TEST=offscreen
  // still starts quickCast for real, with its window past the edge of every monitor, and
  // skips only the test that copies the window from the screen.
  const mode = process.env.QUICKCAST_SELF_TEST;
  const startSkip = skip || (mode === "0" && "QUICKCAST_SELF_TEST=0");
  const windowSkip = startSkip || (mode === "offscreen" && "QUICKCAST_SELF_TEST=offscreen");
  // The host's own log, WebView2 profile and pictures go here, not to quickCast's real data folder.
  const env = { ...process.env, LOCALAPPDATA: join(ROOT, ".tmp", "host-test") };
  const runAhk = (args, timeout = 120000) => spawnSync(ahk, ["/ErrorStdOut", ...args], { cwd: ROOT, encoding: "utf8", timeout, env });

  it("loads without errors", { skip }, () => {
    const result = runAhk(["/Validate", join(ROOT, "laptop", "quickCast.ahk")]);
    assert.equal(result.status, 0, result.stdout + result.stderr);
  });

  it("passes its own tests", { skip }, () => {
    const result = runAhk([join(ROOT, "tests", "ahk", "run.ahk")]);
    const failures = result.stdout.split("\n").filter((line) => line.startsWith("not ok"));
    assert.deepEqual(failures, []);
    assert.equal(result.status, 0, result.stdout.slice(-500));
  });

  // These two show a small window for a few seconds. This one is the only test that starts
  // quickCast as a person does, so it is the one that finds a fault in App.Start.
  it("passes the screen self-test inside the real host", { skip: startSkip }, () => {
    const args = [join(ROOT, "laptop", "quickCast.ahk"), "--self-test", ...(mode === "offscreen" ? ["--off-screen"] : [])];
    const result = runAhk(args, 90000);
    assert.match(result.stdout, /self-test: screen passed, [3-9] bad messages ignored/, result.stdout.slice(0, 2000));
    assert.equal(result.status, 0);
  });

  // Copies the window from the screen after it opens, and after it is hidden and opened again.
  // The pictures stay in .tmp/host-test/quickCast/.
  it("draws the screen each time the window opens", { skip: windowSkip }, () => {
    const result = runAhk([join(ROOT, "laptop", "quickCast.ahk"), "--screen-test"], 90000);
    assert.match(result.stdout, /screen-test: picture 1 has \d+ colors/, result.stdout);
    assert.match(result.stdout, /screen-test: picture 2 has \d+ colors/, result.stdout);
    assert.match(result.stdout, /screen-test: passed/, result.stdout);
    assert.equal(result.status, 0);
  });
});

// AutoHotkey reads names without regard to case, and a name a function assigns is that
// function's own. So a variable named services hides the Services class for the whole
// function, and the first Services.Use() in it fails when it runs, not when the file loads.
describe("AutoHotkey names", () => {
  const folders = [join(ROOT, "laptop", "lib"), join(ROOT, "laptop", "os")];
  const files = folders.flatMap((folder) => readdirSync(folder).filter((name) => name.endsWith(".ahk")).map((name) => join(folder, name)));
  const sources = files.map((path) => ({ path, lines: readFileSync(path, "utf8").split(/\r?\n/).map((line) => line.replace(/\s;.*$|^;.*$/, "")) }));

  it("no variable in the laptop's code hides a class or a function", () => {
    const globals = new Map();
    for (const { lines } of sources) {
      for (const line of lines) {
        const named = line.match(/^class\s+(\w+)/) ?? line.match(/^(\w+)\([^)]*\)\s*(?:\{|=>)/);
        if (named) globals.set(named[1].toLowerCase(), named[1]);
      }
    }
    assert.ok(globals.has("services") && globals.has("note"), "the classes and functions were not found");
    const hidden = [];
    for (const { path, lines } of sources) {
      lines.forEach((line, index) => {
        const names = [];
        // A class's own static value is a property, not a variable.
        const code = line.replace(/^\s*static\s+\w+\s*:=/, "");
        for (const m of code.matchAll(/(?<![\w.%])(\w+)\s*:=/g)) names.push(m[1]);
        for (const m of code.matchAll(/\bfor\s+(\w+)\s*(?:,\s*(\w+))?\s+in\b/g)) names.push(m[1], m[2]);
        for (const m of code.matchAll(/\bcatch\b[^{]*\bas\s+(\w+)/g)) names.push(m[1]);
        for (const m of code.matchAll(/&(\w+)/g)) names.push(m[1]);
        const head = code.match(/^\s*(?:static\s+)?\w+\(([^)]*)\)\s*(?:\{|=>)/);
        if (head) for (const part of head[1].split(",")) names.push(part.trim().match(/^[&*]?(\w+)/)?.[1]);
        for (const name of names) {
          const taken = name && globals.get(name.toLowerCase());
          if (taken) hidden.push(`${path.slice(ROOT.length + 1)}:${index + 1}: ${name} hides ${taken}`);
        }
      });
    }
    assert.deepEqual(hidden, []);
  });
});
