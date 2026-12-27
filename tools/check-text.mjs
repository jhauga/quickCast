#!/usr/bin/env node
// Fails if a file that Git would track holds an em dash, an en dash,
// or a path inside a personal Windows user folder.
// Usage: node tools/check-text.mjs [file ...]
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, rel } from "./lib/config.mjs";

const BINARY_EXTENSIONS = new Set([".png", ".ico", ".jpg", ".jpeg", ".gif", ".webp", ".pdf", ".stl", ".3mf", ".zip", ".bin", ".dll"]);

// Dashes are built from code points so this file passes its own check.
const RULES = [
  { name: "em dash", pattern: new RegExp(String.fromCodePoint(0x2014), "g"), fix: "use a hyphen, a comma or two sentences" },
  { name: "en dash", pattern: new RegExp(String.fromCodePoint(0x2013), "g"), fix: "use a hyphen" },
  {
    name: "personal path",
    pattern: /(?:\b[A-Za-z]:[\\/]{1,2}|\/[a-z]\/)Users[\\/]{1,2}[^\\/\s"'`<>%]+/g,
    fix: "use %USERPROFILE% or a placeholder",
  },
];

export function findTextProblems(text) {
  const problems = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const rule of RULES) {
      for (const match of line.matchAll(rule.pattern)) {
        problems.push({ line: index + 1, column: match.index + 1, rule: rule.name, fix: rule.fix });
      }
    }
  });
  return problems;
}

function trackedFiles() {
  const output = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: ROOT,
    encoding: "utf8",
  });
  return [...new Set(output.split("\0").filter(Boolean))].map((file) => join(ROOT, file));
}

function isBinary(path, buffer) {
  const dot = path.lastIndexOf(".");
  if (dot !== -1 && BINARY_EXTENSIONS.has(path.slice(dot).toLowerCase())) return true;
  return buffer.subarray(0, 8000).includes(0);
}

function main(argv) {
  const files = argv.length ? argv.map((file) => resolve(file)) : trackedFiles();
  let count = 0;
  for (const path of files) {
    let buffer;
    try {
      buffer = readFileSync(path);
    } catch {
      continue; // Deleted but not yet staged.
    }
    if (isBinary(path, buffer)) continue;
    for (const problem of findTextProblems(buffer.toString("utf8"))) {
      count += 1;
      console.error(`${rel(path)}:${problem.line}:${problem.column}: ${problem.rule}, ${problem.fix}`);
    }
  }
  if (count) {
    console.error(`\n${count} text problem(s) in ${files.length} file(s)`);
    return 1;
  }
  console.log(`text: OK (${files.length} files)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
