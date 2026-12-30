import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ROOT } from "../tools/lib/config.mjs";
import { checkFile, headings, publishedPaths, slug } from "../tools/check-links.mjs";
import { check as checkSite, mirrorMarkdown } from "../tools/site.mjs";
import { PICTURES, TICK_BOXES, checkPage } from "../tools/check-built-site.mjs";
import { SHEET_PATH, expected as expectedSheet, testKeys } from "../tools/cheat-sheet.mjs";
import { TEST_KEYS } from "../laptop/gui/js/routing.js";

const read = (path) => readFileSync(join(ROOT, path), "utf8").replace(/\r\n/g, "\n");

describe("link checker", () => {
  const files = { "docs/a.md": "# Title\n\n## Using the laptop closed\n", "hardware/b.md": "# B\n" };
  const exists = (path) => path in files || path === "docs";
  const readFake = (path) => files[path];

  it("makes the same section anchors as GitHub", () => {
    assert.equal(slug("Using the laptop closed"), "using-the-laptop-closed");
    assert.equal(slug("1. Print the case"), "1-print-the-case");
    assert.equal(slug("Battery: `MAX17048`"), "battery-max17048");
    assert.ok(headings("# A\n## A\n").has("a-1"));
  });

  it("passes good links", () => {
    const { errors } = checkFile("docs/c.md", "[a](a.md) [b](a.md#using-the-laptop-closed) [web](https://example.com/)", exists, readFake);
    assert.deepEqual(errors, []);
  });

  it("finds a missing file", () => {
    assert.match(checkFile("docs/c.md", "[x](missing.md)", exists, readFake).errors[0], /does not exist/);
  });

  it("finds a missing section", () => {
    assert.match(checkFile("docs/c.md", "[x](a.md#no-such-part)", exists, readFake).errors[0], /no section #no-such-part/);
  });

  it("finds a website page linking outside docs/", () => {
    assert.match(checkFile("docs/c.md", "[x](../hardware/b.md)", exists, readFake).errors[0], /breaks on the website/);
  });

  it("ignores links inside code", () => {
    assert.deepEqual(checkFile("docs/c.md", "`[x](missing.md)`\n```\n[y](missing.md)\n```", exists, readFake).errors, []);
  });

  it("counts only files Git would publish, and their folders", () => {
    const published = publishedPaths(["README.md", "docs/a.md", "hardware/case/README.md"]);
    assert.ok(published("hardware/case/") && published("hardware") && published("docs/a.md") && published("."));
    assert.ok(!published("PLAN.md"));
    assert.ok(!published("Docs/a.md"));
    assert.match(checkFile("README.md", "[plan](PLAN.md)", published, readFake).errors[0], /PLAN\.md does not exist/);
  });
});

describe("website copies", () => {
  it("are up to date", () => {
    assert.deepEqual(checkSite(), []);
  });

  it("point links back into docs/ and drop links the website cannot follow", () => {
    const out = mirrorMarkdown("hardware/parts-list.md", "[guide](../docs/build-the-remote.md) [map](../config/keymap.json) [power](power.md)");
    assert.match(out, /\[guide\]\(\.\.\/build-the-remote\.md\)/);
    assert.match(out, /map \(`config\/keymap\.json` in the project\)/);
    assert.match(out, /\[power\]\(power\.md\)/);
  });
});

describe("website menu", () => {
  it("lists every page of docs/ once, and no page that is not there", () => {
    const pages = readdirSync(join(ROOT, "docs"), { recursive: true }).map((name) => String(name).replace(/\\/g, "/")).filter((name) => name.endsWith(".md"));
    // index.md is the site's root, a README.md is its folder, and any other page is <name>.html.
    const address = (file) => `/${file.replace(/(^|\/)(index|README)\.md$/, "$1").replace(/\.md$/, ".html")}`;
    const menu = JSON.parse(read("docs/_data/nav.json")).flatMap((group) => group.pages);
    assert.deepEqual(menu.filter((item) => item.url).map((item) => item.url).sort(), pages.map(address).sort());
    assert.ok(menu.every((item) => item.title && (item.url || item.repository)));
  });

  // GitHub's build runs Liquid over each page before its Markdown, also inside code
  // marks, so a page that writes a Liquid tag breaks the build or loses the text.
  it("has no Liquid tag in a page's own text", () => {
    const pages = readdirSync(join(ROOT, "docs"), { recursive: true }).map((name) => String(name).replace(/\\/g, "/")).filter((name) => name.endsWith(".md"));
    const marked = pages.filter((file) => /\{%|\{\{/.test(read(`docs/${file}`)));
    assert.deepEqual(marked, []);
  });
});

// A small built page in the shape the layout writes, on a site with the base path /base.
describe("built website check", () => {
  const good = `<title>Guide | Site</title>
<a class="brand" href="/base/">Site home</a>
<nav aria-label="Main"><ul><li><a href="/base/">Home</a></li>
<li><a href="/base/guide.html" aria-current="page">Guide</a>
<ul class="menu-sections"><li><a href="#one">One</a></li><li><a href="#two">Two x</a></li></ul></li>
<li><a href="/base/case/">Case</a></li><li><a href="https://example.com/source">Source code</a></li></ul></nav>
<main><h1 id="guide">Guide</h1><h2 id="one">One</h2><h2 id="two">Two <code>x</code></h2></main>`;
  const exists = (file) => ["index.html", "guide.html", "case/index.html"].includes(file);
  const errorsAfter = (change, file = "guide.html") => checkPage(change(good), file, exists, "Site");

  it("passes a good page, with or without a base path", () => {
    assert.deepEqual(errorsAfter((html) => html), []);
    assert.deepEqual(errorsAfter((html) => html.replaceAll("/base/", "/")), []);
  });

  it("fails each rule when a page breaks it", () => {
    const cases = [
      [(html) => html.replace("</main>", '</main><nav aria-label="Main"></nav>'), /has 2 menus/],
      [(html) => html.replace(' aria-current="page"', ""), /marks 0 links as the current page/],
      [(html) => html.replace(' aria-current="page"', "").replace('<a href="/base/">', '<a href="/base/" aria-current="page">'), /marks \/base\/ as the current page, not \/base\/guide\.html/],
      [(html) => html.replace('<li><a href="#two">Two x</a></li>', ""), /lists the sections \[#one One\], but the page's <h2 id> headings are \[#one One, #two Two x\]/],
      [(html) => html.replace('<h2 id="one">One</h2>', ""), /lists the sections/],
      [(html) => html.replace('href="/base/case/"', 'href="/base/missing.html"'), /"Case" goes to \/base\/missing\.html, but the site has no missing\.html/],
      [(html) => html.replace('href="/base/case/"', 'href="case/"'), /does not start with \/base\//],
      [(html) => html.replace("Guide | Site", "Site"), /its <title> is only "Site"/],
    ];
    for (const [change, expected] of cases) {
      const errors = errorsAfter(change);
      assert.ok(errors.some((e) => expected.test(e)), `${expected}: ${errors.join("; ")}`);
    }
  });

  it("fails when a tick box is missing, left as [ ], or outside a table cell", () => {
    const box = '<td class="tick"><label><input type="checkbox"><span class="visually-hidden">Done</span></label></td>';
    const list = (cells) => good.replaceAll("guide.html", "end-to-end-checklist.html").replace("</main>", `<table><tr>${cells}</tr></table></main>`);
    const errorsFor = (cells) => checkPage(list(cells), "end-to-end-checklist.html", (file) => file === "end-to-end-checklist.html" || exists(file), "Site");
    assert.deepEqual(errorsFor(box.repeat(14)), []);
    assert.match(errorsFor(box.repeat(13)).join("; "), /has 13 tick boxes, not 14/);
    assert.match(errorsFor(box.repeat(13) + "<td>[ ]</td>").join("; "), /1 table cell\(s\) still hold \[ \] or \[x\]/);
    assert.match(errorsFor(box.repeat(14) + "<td>[x]</td>").join("; "), /1 table cell\(s\) still hold/);
    assert.match(errorsFor(box.repeat(13) + '<p><input type="checkbox"></p>').join("; "), /1 of its 14 tick boxes are not in a table cell/);
  });

  it("counts a tick box for each row of the checklist's Markdown, which stays plain", () => {
    const text = read("docs/end-to-end-checklist.md");
    assert.equal(text.split("\n").filter((line) => line.startsWith("| [ ] |")).length, TICK_BOXES["end-to-end-checklist.html"]);
    assert.ok(!/<input|<td/i.test(text), "the checklist's Markdown holds no HTML for its boxes");
  });

  it("fails when the mockup page lacks a picture, or a picture's file was not built", () => {
    const [first, second] = PICTURES["breadboard-mockup.html"];
    const page = (pictures) => good.replaceAll("guide.html", "breadboard-mockup.html").replace("</main>", `${pictures.map((src) => `<img src="/base/${src}" alt="">`).join("")}</main>`);
    const built = (file) => file === "breadboard-mockup.html" || PICTURES["breadboard-mockup.html"].includes(file) || exists(file);
    assert.deepEqual(checkPage(page([first, second]), "breadboard-mockup.html", built, "Site"), []);
    assert.deepEqual(checkPage(page([first]), "breadboard-mockup.html", built, "Site"), [`breadboard-mockup.html: does not show the picture ${second}`]);
    const missing = checkPage(page([first, second]), "breadboard-mockup.html", (file) => file !== second && built(file), "Site");
    assert.deepEqual(missing, [`breadboard-mockup.html: the site has no ${second}`]);
    // The pictures the page must show are the ones its Markdown shows.
    const shown = [...read("docs/breadboard-mockup.md").matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
    assert.deepEqual(shown, PICTURES["breadboard-mockup.html"]);
  });

  it("lets the home page keep the site's name as its title", () => {
    const home = good.replace("Guide | Site", "Site").replace(' aria-current="page"', "").replace('<a href="/base/">', '<a href="/base/" aria-current="page">').replace(/<ul class="menu-sections">.*<\/ul>/, "").replace(/<h2.*<\/h2>/, "");
    assert.deepEqual(checkPage(home, "index.html", exists, "Site"), []);
  });
});

describe("cheat sheet", () => {
  it("is up to date with the key map", () => {
    assert.equal(read("docs/key-map-cheat-sheet.md"), expectedSheet());
    assert.ok(SHEET_PATH.endsWith("key-map-cheat-sheet.md"));
  });

  it("lists the same test keys as the screen's test mode", () => {
    const ahk = testKeys(read("laptop/lib/Keys.ahk"));
    const browserNames = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", PageUp: "PgUp", PageDown: "PgDn" };
    const fromScreen = new Map(Object.entries(TEST_KEYS).map(([key, id]) => [id, browserNames[key] ?? key]));
    assert.equal(ahk.size, 15);
    assert.deepEqual(new Map([...ahk].sort()), new Map([...fromScreen].sort()));
  });
});

describe("plain-language guides", () => {
  for (const file of ["README.md", "docs/index.md", "docs/set-up-the-laptop.md", "docs/try-without-the-remote.md", "docs/test-with-the-tv.md", "docs/play-with-a-filter.md", "docs/program-the-remote.md", "docs/build-the-remote.md", "docs/end-to-end-checklist.md", "docs/compatible-esp32-boards.md", "docs/breadboard-mockup.md", "hardware/wokwi/README.md"]) {
    it(`${file} starts with the explain-like-i-am-5 marker`, () => {
      assert.ok(read(file).startsWith("<!-- explain-like-i-am-5 -->"));
    });
  }

  it("keep the README's developer section unchanged", () => {
    assert.match(read("README.md"), /## For developers\n\n```text\nnpm ci\nnpm test\nnpm run check\n```\n\nSee \[docs\/developers\.md\]\(docs\/developers\.md\) for what each check does\./);
  });
});
