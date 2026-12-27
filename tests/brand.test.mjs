import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { ROOT } from "../tools/lib/config.mjs";
import { ICO_SIZES, ICON_SIZES, buildIco } from "../tools/export-brand.mjs";

const brand = (...parts) => join(ROOT, "brand", ...parts);

describe("brand files", () => {
  it("include the icon and logo as SVG, PNG and ICO", () => {
    for (const file of ["icon.svg", "icon-16.svg", "logo.svg", "icon.ico"]) assert.ok(existsSync(brand(file)), file);
    for (const size of ICON_SIZES) assert.ok(existsSync(brand("png", `icon-${size}.png`)), `icon-${size}.png`);
  });

  it("draw the 16 px icon on whole pixels", () => {
    const svg = readFileSync(brand("icon-16.svg"), "utf8");
    assert.match(svg, /viewBox="0 0 16 16"/);
    const numbers = [...svg.matchAll(/\b(?:x|y|width|height|rx)="([^"]+)"/g)].map((m) => m[1]);
    const path = svg.match(/ d="([^"]+)"/)[1].match(/\d+(\.\d+)?/g);
    for (const value of [...numbers, ...path]) assert.ok(Number.isInteger(Number(value)), value);
  });

  it("put every size into icon.ico", () => {
    const ico = readFileSync(brand("icon.ico"));
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), ICO_SIZES.length);
    const sizes = ICO_SIZES.map((_, i) => ico.readUInt8(6 + i * 16) || 256);
    assert.deepEqual(sizes, ICO_SIZES);
  });
});

describe("buildIco", () => {
  it("writes a directory entry that points at each image", () => {
    const images = [
      { size: 16, png: Buffer.from("first") },
      { size: 256, png: Buffer.from("second") },
    ];
    const ico = buildIco(images);
    assert.equal(ico.readUInt16LE(4), 2);
    assert.equal(ico.readUInt8(6), 16);
    assert.equal(ico.readUInt8(22), 0, "256 px is stored as 0");
    const offset = ico.readUInt32LE(6 + 12);
    const length = ico.readUInt32LE(6 + 8);
    assert.equal(ico.subarray(offset, offset + length).toString(), "first");
    assert.equal(ico.length, 6 + 2 * 16 + 5 + 6);
  });
});
