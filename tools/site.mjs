#!/usr/bin/env node
// GitHub Pages publishes only docs/. This copies the guides that live elsewhere in the
// repository into docs/, at the same relative paths, so the same links work on GitHub
// and on the website. Links back into docs/ are adjusted, and links to files the
// website does not publish become plain text.
// Usage:
//   node tools/site.mjs           check that the copies are up to date
//   node tools/site.mjs --write   rewrite them
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, rel } from "./lib/config.mjs";

export const MIRRORED = [
  "hardware/parts-list.md",
  "hardware/wiring.md",
  "hardware/breadboard.md",
  "hardware/breadboard.svg",
  "hardware/breadboard-dev-board.md",
  "hardware/breadboard-dev-board.svg",
  "hardware/power.md",
  "hardware/feather-esp32-s3.json",
  "hardware/esp32-devkit-v1.json",
  "hardware/case/README.md",
  "hardware/case/preview-tray.png",
  "hardware/case/preview-lid.png",
  "hardware/case/preview-test-piece.png",
  "hardware/wokwi/README.md",
  "esp32/README.md",
  "esp32/emulator/README.md",
];
const MIRROR_DIRS = ["hardware", "esp32"];

const toPosix = (path) => path.split("\\").join("/");

// The copy of one Markdown file, with its links adjusted for its place in docs/.
export function mirrorMarkdown(source, text) {
  const fromDir = posix.dirname(source);
  const body = text.replace(/(!?)\[([^\]]*)\]\(([^)\s]+)\)/g, (whole, bang, label, target) => {
    if (/^[a-z]+:/i.test(target) || target.startsWith("#")) return whole;
    const [path, anchor] = target.split("#");
    const resolved = posix.normalize(posix.join(fromDir, decodeURIComponent(path)));
    const suffix = anchor ? `#${anchor}` : "";
    if (MIRRORED.includes(resolved) || MIRRORED.includes(posix.join(resolved, "README.md"))) return whole;
    if (resolved.startsWith("docs/")) {
      const fromInDocs = posix.join("docs", fromDir);
      return `${bang}[${label}](${posix.relative(fromInDocs, resolved)}${suffix})`;
    }
    return label === path || label === `\`${path}\`` ? `\`${resolved}\`` : `${label} (\`${resolved}\` in the project)`;
  });
  const note = `<!-- Copied from ${source} by tools/site.mjs for the website. Edit ${source}, then run npm run site. -->`;
  const lines = body.split("\n");
  if (lines[0].startsWith("<!-- explain-like-i-am-5 -->")) return [lines[0], note, ...lines.slice(1)].join("\n");
  return `${note}\n${body}`;
}

export function expectedMirror() {
  const files = new Map();
  for (const source of MIRRORED) {
    const bytes = readFileSync(join(ROOT, source));
    const out = source.endsWith(".md") ? Buffer.from(mirrorMarkdown(source, bytes.toString("utf8").replace(/\r\n/g, "\n"))) : bytes;
    files.set(posix.join("docs", source), out);
  }
  return files;
}

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [toPosix(relative(ROOT, path))];
  });
}

export function check() {
  const errors = [];
  const expected = expectedMirror();
  for (const [path, bytes] of expected) {
    const full = join(ROOT, path);
    if (!existsSync(full)) errors.push(`${path} is missing. Run: npm run site`);
    else {
      const current = readFileSync(full);
      const same = path.endsWith(".md") ? current.toString("utf8").replace(/\r\n/g, "\n") === bytes.toString("utf8") : current.equals(bytes);
      if (!same) errors.push(`${path} is out of date. Run: npm run site`);
    }
  }
  for (const dir of MIRROR_DIRS) {
    for (const path of filesUnder(join(ROOT, "docs", dir))) if (!expected.has(path)) errors.push(`${path} is not a copy of anything. Remove it`);
  }
  return errors;
}

function main(argv) {
  if (argv.includes("--write")) {
    for (const [path, bytes] of expectedMirror()) {
      mkdirSync(dirname(join(ROOT, path)), { recursive: true });
      writeFileSync(join(ROOT, path), bytes);
      console.log(`wrote ${path}`);
    }
  }
  const errors = check();
  if (errors.length) {
    for (const message of errors) console.error(`site: ${message}`);
    return 1;
  }
  console.log(`site: OK (${MIRRORED.length} files copied into docs/ are up to date)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}

export { rel };
