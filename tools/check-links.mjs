#!/usr/bin/env node
// Checks every link in the Markdown files Git would track: the file it points to exists,
// a #section exists in that file, and links in docs/ stay inside docs/, because the
// website publishes only that folder.
// Usage:
//   node tools/check-links.mjs              check links inside the repository
//   node tools/check-links.mjs --external   also fetch every web address
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./lib/config.mjs";

// GitHub's heading anchors: lower case, punctuation removed, spaces as hyphens.
export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[`*_]/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}

export function headings(text) {
  const anchors = new Set();
  const counts = new Map();
  let fenced = false;
  for (const line of text.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const base = slug(m[1]);
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    anchors.add(n ? `${base}-${n}` : base);
  }
  for (const m of text.matchAll(/<a (?:name|id)="([^"]+)"/g)) anchors.add(m[1]);
  return anchors;
}

// Links outside code: [text](target), ![alt](target), and src or href in HTML.
export function links(text) {
  const found = [];
  let fenced = false;
  text.split("\n").forEach((line, index) => {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced) return;
    const plain = line.replace(/`[^`]*`/g, "");
    for (const m of plain.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) found.push({ line: index + 1, target: m[1] });
    for (const m of plain.matchAll(/\b(?:src|href)="([^"]+)"/g)) if (!m[1].includes("{{")) found.push({ line: index + 1, target: m[1] });
  });
  return found;
}

function gitFiles() {
  const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" });
  return [...new Set(out.split("\0").filter(Boolean))];
}

// The files Git would publish and their folders. A file Git ignores, such as a local
// design note, exists on this laptop but not on GitHub, so a link to it counts as missing.
export function publishedPaths(files) {
  const paths = new Set(["."]);
  for (const file of files) {
    paths.add(file);
    for (let dir = posix.dirname(file); dir !== "."; dir = posix.dirname(dir)) paths.add(dir);
  }
  return (path) => paths.has(path.replace(/\/+$/, "") || ".");
}

export function checkFile(file, text, exists = (p) => existsSync(join(ROOT, p)), read = (p) => readFileSync(join(ROOT, p), "utf8")) {
  const errors = [];
  const external = [];
  const dir = posix.dirname(file);
  for (const { line, target } of links(text)) {
    const where = `${file}:${line}`;
    if (/^(https?:)?\/\//i.test(target)) {
      external.push({ where, url: target });
      continue;
    }
    if (/^[a-z]+:/i.test(target)) continue;
    const [rawPath, anchor] = target.split("#");
    const path = rawPath ? posix.normalize(posix.join(dir, decodeURIComponent(rawPath))) : file;
    if (path.startsWith("..")) {
      errors.push(`${where}: ${target} points outside the repository`);
      continue;
    }
    if (!exists(path)) {
      errors.push(`${where}: ${target} does not exist`);
      continue;
    }
    if (file.startsWith("docs/") && !path.startsWith("docs/")) errors.push(`${where}: ${target} is outside docs/, so it breaks on the website`);
    if (anchor) {
      let mdFile = path;
      if (!path.endsWith(".md")) mdFile = posix.join(path, "README.md");
      if (mdFile.endsWith(".md") && exists(mdFile) && !headings(read(mdFile)).has(anchor)) errors.push(`${where}: no section #${anchor} in ${mdFile}`);
    }
  }
  return { errors, external };
}

async function checkExternal(list) {
  const unique = [...new Map(list.map((x) => [x.url, x])).values()];
  const problems = [];
  await Promise.all(
    unique.map(async ({ where, url }) => {
      try {
        const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000), headers: { "user-agent": "Mozilla/5.0 quickCast link check" } });
        if (res.status >= 400) problems.push(`${where}: ${url} answered ${res.status}`);
      } catch (error) {
        problems.push(`${where}: ${url} failed (${error.cause?.code ?? error.name})`);
      }
    }),
  );
  return { problems, count: unique.length };
}

async function main(argv) {
  const all = gitFiles();
  const exists = publishedPaths(all);
  const files = all.filter((f) => f.endsWith(".md"));
  const errors = [];
  const external = [];
  for (const file of files) {
    const result = checkFile(file, readFileSync(join(ROOT, file), "utf8").replace(/\r\n/g, "\n"), exists);
    errors.push(...result.errors);
    external.push(...result.external);
  }
  if (argv.includes("--external")) {
    const { problems, count } = await checkExternal(external);
    console.log(`links: fetched ${count} web addresses, ${problems.length} problem(s)`);
    for (const p of problems) console.log(`  - ${p}`);
  }
  if (errors.length) {
    console.error(`links: ${errors.length} broken link(s) in ${files.length} files`);
    for (const e of errors) console.error(`  - ${e}`);
    return 1;
  }
  console.log(`links: OK (${files.length} Markdown files)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}

export { statSync };
