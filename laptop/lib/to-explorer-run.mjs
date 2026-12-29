#!/usr/bin/env node
// The script quickCast starts to open a page or a program through to-explorer. The work is
// in to-explorer-lib.mjs. This file is started, never loaded by another, so it runs whenever
// Node reads it, with no test of whether it is the script Node was started with: Node gives
// a script its own address with folder links followed, and the path it was started with as
// typed, so such a test is false behind a junction or a symlink, and the script would end
// with no result and no error.
// Usage: node to-explorer-run.mjs <request.json> <result.json>
//        node to-explorer-run.mjs --check
// --check plans opening a page, opens nothing, and prints ok, or the reason it cannot.
import { readFileSync, writeFileSync } from "node:fs";
import { check, run } from "./to-explorer-lib.mjs";

function main([requestPath, resultPath]) {
  if (requestPath === "--check") {
    const output = check();
    process.stdout.write(`${output.ok ? "ok" : output.error || "could not plan opening a page"}\n`);
    return output.ok ? 0 : 1;
  }
  if (!requestPath || !resultPath) {
    process.stderr.write("usage: node to-explorer-run.mjs <request.json> <result.json> | --check\n");
    return 2;
  }
  let output;
  try {
    output = run(JSON.parse(readFileSync(requestPath, "utf8")));
  } catch (error) {
    output = { ok: false, error: error.message, result: null };
  }
  writeFileSync(resultPath, JSON.stringify(output));
  return output.ok ? 0 : 1;
}

process.exitCode = main(process.argv.slice(2));
