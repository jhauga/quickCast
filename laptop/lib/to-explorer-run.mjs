#!/usr/bin/env node
// Runs the to-explorer CLI for quickCast: always with --json and --no-exec, never through a shell,
// so an address with a quote mark or an ampersand reaches it unchanged.
// Usage: node to-explorer-run.mjs <request.json> <result.json>
// request.json: { "config": "<generated to-explorer config>", "args": ["--chrome", "https://..."], "dryRun": false }
// result.json:  { "ok": true|false, "error": "...", "result": <to-explorer JSON output> }
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export const CLI = fileURLToPath(new URL("../../node_modules/to-explorer/dist/cli.js", import.meta.url));

// Only these flags may reach to-explorer from a request. Every other argument
// must be a target: an http or https address after --chrome, or a file path.
const ALLOWED_FLAGS = new Set(["--chrome", "-f"]);

export function checkArgs(args) {
  if (!Array.isArray(args) || args.length === 0) return "no targets";
  let browserMode = false;
  for (const arg of args) {
    if (typeof arg !== "string" || arg.length === 0 || arg.length > 2048) return "bad argument";
    if (ALLOWED_FLAGS.has(arg)) {
      browserMode = arg === "--chrome";
      continue;
    }
    if (arg.startsWith("-")) return `flag not allowed: ${arg}`;
    if (browserMode && !/^https?:\/\/\S+$/i.test(arg)) return `only http and https addresses can open: ${arg}`;
    if (!browserMode && !/\.exe$/i.test(arg)) return `only programs on the app list can start: ${arg}`;
  }
  return "";
}

export function buildCommand(request) {
  const args = ["--json", "--no-exec", "--config", request.config];
  if (request.dryRun) args.push("--dry-run");
  return [CLI, ...args, ...request.args];
}

export function run(request) {
  const problem = checkArgs(request.args);
  if (problem) return { ok: false, error: problem, result: null };
  if (typeof request.config !== "string" || !existsSync(request.config)) {
    return { ok: false, error: "the to-explorer config file is missing", result: null };
  }
  if (!existsSync(CLI)) return { ok: false, error: "to-explorer is not installed. Run npm install", result: null };

  const env = { ...process.env, TO_EXPLORER_NO_EXEC: "1" };
  delete env.TO_EXPLORER_BROWSER;
  delete env.TO_EXPLORER_EDITOR;
  delete env.TO_EXPLORER_CONFIG;

  const child = spawnSync(process.execPath, buildCommand(request), {
    env,
    encoding: "utf8",
    shell: false,
    timeout: 20000,
    windowsHide: true,
  });
  if (child.error) return { ok: false, error: child.error.message, result: null };
  let result = null;
  try {
    result = JSON.parse(child.stdout);
  } catch {
    return { ok: false, error: `to-explorer gave no JSON result (exit ${child.status})`, result: null };
  }
  const failed = (result.actions ?? []).find((action) => !action.ok);
  return { ok: Boolean(result.ok), error: failed ? failed.error ?? "could not open" : "", result };
}

function main([requestPath, resultPath]) {
  let output;
  try {
    output = run(JSON.parse(readFileSync(requestPath, "utf8")));
  } catch (error) {
    output = { ok: false, error: error.message, result: null };
  }
  writeFileSync(resultPath, JSON.stringify(output));
  return output.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
