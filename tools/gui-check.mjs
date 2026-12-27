#!/usr/bin/env node
// Runs the quickCast screen's self-test in a headless Chrome or Edge, and saves screenshots.
// The screen runs on example data. Nothing outside 127.0.0.1 is contacted, and a
// throwaway browser profile is used.
// Usage: node tools/gui-check.mjs [--screenshots <folder>] [--browser <path>]
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT, rel } from "./lib/config.mjs";

const GUI = join(ROOT, "laptop", "gui");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
export const SIZES = [
  [1920, 1080],
  [3840, 2160],
];
export const SCREENS = ["home", "bookmarks", "presets", "settings", "setup"];

export function findBrowser(explicit) {
  const candidates = [
    explicit,
    process.env.QUICKCAST_BROWSER,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ];
  return candidates.find((path) => path && existsSync(path)) ?? null;
}

function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const file = normalize(join(GUI, decodeURIComponent(url.pathname)));
    if (!file.startsWith(GUI) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
    response.end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

const execFileAsync = promisify(execFile);

// Asynchronous, so the local server in this process can answer the browser.
async function runBrowser(browser, profile, args) {
  const { stdout } = await execFileAsync(
    browser,
    ["--headless=new", "--disable-gpu", "--disable-extensions", "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", `--user-data-dir=${profile}`, ...args],
    { encoding: "utf8", timeout: 60000, maxBuffer: 32 * 1024 * 1024, windowsHide: true },
  );
  return stdout;
}

export async function check({ browser, screenshots }) {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  const profile = mkdtempSync(join(tmpdir(), "quickcast-headless-"));
  try {
    const dom = await runBrowser(browser, profile, ["--window-size=1920,1080", "--virtual-time-budget=5000", "--dump-dom", `${base}?selftest`]);
    const match = dom.match(/<pre id="selftest-result">([^<]*)<\/pre>/);
    const result = match ? JSON.parse(match[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")) : null;
    const shots = [];
    if (screenshots) {
      mkdirSync(screenshots, { recursive: true });
      for (const [width, height] of SIZES) {
        for (const screen of SCREENS) {
          const file = join(screenshots, `${screen}-${width}x${height}.png`);
          await runBrowser(browser, profile, [
            `--window-size=${width},${height}`,
            "--force-device-scale-factor=1",
            "--virtual-time-budget=3000",
            `--screenshot=${file}`,
            `${base}?screen=${screen}`,
          ]);
          if (existsSync(file)) shots.push(file);
        }
      }
    }
    return { result, shots };
  } finally {
    server.close();
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
}

async function main(argv) {
  const option = (name) => {
    const index = argv.indexOf(name);
    return index === -1 ? undefined : argv[index + 1];
  };
  const browser = findBrowser(option("--browser"));
  if (!browser) {
    console.log("gui-check: skipped, no Chrome, Edge or Chromium found");
    return 0;
  }
  const screenshots = option("--screenshots") ? resolve(option("--screenshots")) : undefined;
  const { result, shots } = await check({ browser, screenshots });
  if (!result) {
    console.error("gui-check: the self-test gave no result");
    return 1;
  }
  console.log(`gui-check: ${result.checks} checks on ${result.screens} screens, ${result.ok ? "all passed" : "FAILED"}`);
  for (const failure of result.failures) console.error(`  - ${failure}`);
  for (const shot of shots) console.log(`saved ${rel(shot)}`);
  return result.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
