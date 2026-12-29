import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ROOT } from "../tools/lib/config.mjs";
import { checkFile, headings, publishedPaths, slug } from "../tools/check-links.mjs";
import { check as checkSite, mirrorMarkdown } from "../tools/site.mjs";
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
  for (const file of ["README.md", "docs/index.md", "docs/set-up-the-laptop.md", "docs/try-without-the-remote.md", "docs/test-with-the-tv.md", "docs/play-with-a-filter.md", "docs/program-the-remote.md", "docs/build-the-remote.md", "docs/end-to-end-checklist.md", "hardware/wokwi/README.md"]) {
    it(`${file} starts with the explain-like-i-am-5 marker`, () => {
      assert.ok(read(file).startsWith("<!-- explain-like-i-am-5 -->"));
    });
  }

  it("keep the README's developer section unchanged", () => {
    assert.match(read("README.md"), /## For developers\n\n```text\nnpm ci\nnpm test\nnpm run check\n```\n\nSee \[docs\/developers\.md\]\(docs\/developers\.md\) for what each check does\./);
  });
});
