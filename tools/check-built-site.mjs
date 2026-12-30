#!/usr/bin/env node
// Checks a built copy of the website, such as the _site folder GitHub's build makes.
// On every page: the menu is there once, this page is the one marked in it, the page's
// sections are listed under its name, every menu link leads to a page that was built,
// and the browser tab's title names the page. No [ ] is left in a table cell where a tick
// box belongs, and the checklist has all its tick boxes. The mockup page shows both of its
// pictures, and their files were built.
// Usage: node tools/check-built-site.mjs <folder>
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const text = (html) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
const attribute = (tag, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];
const links = (html) => [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({ tag: m[1], href: attribute(m[1], "href") ?? "", text: text(m[2]) }));
const SECTIONS = /<ul class="menu-sections">([\s\S]*?)<\/ul>/g;
const sameList = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);

// Pages with a Done column, and how many tick boxes each has: one for each row of the
// table in its Markdown file.
export const TICK_BOXES = { "end-to-end-checklist.html": 14 };

// Pages that must show pictures, and the pictures, as paths inside the built folder.
export const PICTURES = { "breadboard-mockup.html": ["assets/mockup/feather-esp32-s3.svg", "assets/mockup/esp32-dev-board.svg"] };

// The problems of one page. file is the page's path inside the built folder, with
// forward slashes. exists(path) says whether the folder has that file. siteTitle is the
// home page's <title>.
export function checkPage(html, file, exists, siteTitle) {
  const errors = [];
  const address = `/${file}`.replace(/index\.html$/, "");

  const title = text(/<title>([\s\S]*?)<\/title>/.exec(html)?.[1] ?? "");
  if (!title) errors.push(`${file}: has no <title>`);
  else if (address !== "/" && title === siteTitle) errors.push(`${file}: its <title> is only "${title}". The page is missing from the menu's data, or its address there is wrong`);

  const raw = (html.match(/<td>\[[ x]\]<\/td>/g) ?? []).length;
  if (raw) errors.push(`${file}: ${raw} table cell(s) still hold [ ] or [x]. The layout makes a tick box of each`);
  const boxes = (html.match(/<input type="checkbox"/g) ?? []).length;
  const inCells = (html.match(/<td\b[^>]*>\s*<label>\s*<input type="checkbox"/g) ?? []).length;
  if (boxes !== inCells) errors.push(`${file}: ${boxes - inCells} of its ${boxes} tick boxes are not in a table cell`);
  if (file in TICK_BOXES && boxes !== TICK_BOXES[file]) errors.push(`${file}: has ${boxes} tick boxes, not ${TICK_BOXES[file]}`);

  const shown = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => attribute(m[0], "src") ?? "");
  for (const picture of PICTURES[file] ?? []) {
    if (!shown.some((src) => src === picture || src.endsWith(`/${picture}`))) errors.push(`${file}: does not show the picture ${picture}`);
    if (!exists(picture)) errors.push(`${file}: the site has no ${picture}`);
  }

  const navs = [...html.matchAll(/<nav aria-label="Main">([\s\S]*?)<\/nav>/g)];
  if (navs.length !== 1) {
    errors.push(`${file}: has ${navs.length} menus (<nav aria-label="Main">), not 1`);
    return errors;
  }
  const nav = navs[0][1];

  // Links start with the site's base path: /quickCast on GitHub, nothing in a local build.
  const home = links(html).find((link) => /\bclass="brand"/.test(link.tag));
  if (!home) errors.push(`${file}: has no home link (<a class="brand">) to take the site's base path from`);
  const base = (home?.href ?? "/").replace(/\/$/, "");
  const menu = links(nav.replace(SECTIONS, ""));

  const current = menu.filter((link) => attribute(link.tag, "aria-current") === "page");
  if (current.length !== 1) errors.push(`${file}: the menu marks ${current.length} links as the current page, not 1`);
  else if (current[0].href !== base + address) errors.push(`${file}: the menu marks ${current[0].href} as the current page, not ${base + address}`);

  const headings = [...(/<main\b[^>]*>([\s\S]*)<\/main>/.exec(html)?.[1] ?? "").matchAll(/<h2\b[^>]*\bid="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => `#${m[1]} ${text(m[2])}`);
  const nested = /<a\b[^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>\s*<ul class="menu-sections">([\s\S]*?)<\/ul>/.exec(nav);
  const listed = nested ? links(nested[1]).map((link) => `${link.href} ${link.text}`) : [];
  if ([...nav.matchAll(SECTIONS)].length > (nested ? 1 : 0)) errors.push(`${file}: the menu has a list of sections that is not under the current page`);
  if (!sameList(headings, listed)) errors.push(`${file}: the menu lists the sections [${listed.join(", ")}], but the page's <h2 id> headings are [${headings.join(", ")}]`);

  for (const link of menu) {
    if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(link.href)) continue;
    if (!link.href.startsWith(`${base}/`)) {
      errors.push(`${file}: the menu link "${link.text}" goes to ${link.href || "nothing"}, which does not start with ${base}/`);
      continue;
    }
    const path = link.href.slice(base.length + 1).replace(/#.*$/, "");
    const target = path === "" || path.endsWith("/") ? `${path}index.html` : path;
    if (!exists(target)) errors.push(`${file}: the menu link "${link.text}" goes to ${link.href}, but the site has no ${target}`);
  }
  return errors;
}

export function checkSite(folder) {
  const files = readdirSync(folder, { recursive: true }).map((name) => String(name).replace(/\\/g, "/")).filter((name) => name.endsWith(".html")).sort();
  if (!files.includes("index.html")) return { pages: files.length, errors: [`${folder} has no index.html. Is it a built copy of the website?`] };
  const read = (file) => readFileSync(join(folder, file), "utf8");
  const siteTitle = text(/<title>([\s\S]*?)<\/title>/.exec(read("index.html"))?.[1] ?? "");
  const exists = (file) => existsSync(join(folder, file));
  return { pages: files.length, errors: files.flatMap((file) => checkPage(read(file), file, exists, siteTitle)) };
}

function main(argv) {
  const folder = argv[0];
  if (!folder || !existsSync(folder)) {
    console.error("Usage: node tools/check-built-site.mjs <folder>   (a built copy of the website, such as _site)");
    return 2;
  }
  const { pages, errors } = checkSite(folder);
  if (errors.length) {
    console.error(`built site: ${errors.length} problem(s)`);
    for (const message of errors) console.error(`  - ${message}`);
    return 1;
  }
  console.log(`built site: OK (${pages} pages: the menu, the current page, its sections, the menu's links, the tab titles, the tick boxes, the mockup pictures)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
