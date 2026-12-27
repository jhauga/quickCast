#!/usr/bin/env node
// Exports brand/icon.svg, brand/icon-16.svg and brand/logo.svg to PNG and ICO,
// and copies the files the website and the quickCast screen need.
// Usage: npm run brand
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { Resvg } from "@resvg/resvg-js";
import { ROOT, rel } from "./lib/config.mjs";

const BRAND_DIR = join(ROOT, "brand");
const PNG_DIR = join(BRAND_DIR, "png");
const SITE_DIR = join(ROOT, "docs", "assets", "brand");

export const ICON_SIZES = [16, 24, 32, 48, 64, 128, 180, 256, 512];
export const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256];
const LOGO_HEIGHTS = [64, 128, 256];

function renderPng(svg, fitTo) {
  const resvg = new Resvg(svg, { fitTo, font: { loadSystemFonts: true, defaultFontFamily: "Arial" } });
  return resvg.render().asPng();
}

// Builds an ICO file that holds one PNG image per size (supported since Windows Vista).
export function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((image) => image.png)]);
}

function write(path, data) {
  writeFileSync(path, data);
  console.log(`wrote ${rel(path)}`);
}

function main() {
  mkdirSync(PNG_DIR, { recursive: true });
  mkdirSync(SITE_DIR, { recursive: true });

  const icon = readFileSync(join(BRAND_DIR, "icon.svg"), "utf8");
  const icon16 = readFileSync(join(BRAND_DIR, "icon-16.svg"), "utf8");
  const logo = readFileSync(join(BRAND_DIR, "logo.svg"), "utf8");

  const pngs = new Map();
  for (const size of ICON_SIZES) {
    const png = renderPng(size === 16 ? icon16 : icon, { mode: "width", value: size });
    pngs.set(size, png);
    write(join(PNG_DIR, `icon-${size}.png`), png);
  }
  for (const height of LOGO_HEIGHTS) {
    write(join(PNG_DIR, `logo-${height}.png`), renderPng(logo, { mode: "height", value: height }));
  }
  write(join(BRAND_DIR, "icon.ico"), buildIco(ICO_SIZES.map((size) => ({ size, png: pngs.get(size) }))));

  for (const [from, to] of [
    [join(BRAND_DIR, "icon.svg"), "icon.svg"],
    [join(BRAND_DIR, "logo.svg"), "logo.svg"],
    [join(BRAND_DIR, "icon.ico"), "favicon.ico"],
    [join(PNG_DIR, "icon-180.png"), "apple-touch-icon.png"],
    [join(PNG_DIR, "logo-128.png"), "logo-128.png"],
  ]) {
    copyFileSync(from, join(SITE_DIR, to));
    console.log(`copied ${rel(join(SITE_DIR, to))}`);
  }
  const guiIcon = join(ROOT, "laptop", "gui", "img", "icon.svg");
  copyFileSync(join(BRAND_DIR, "icon.svg"), guiIcon);
  console.log(`copied ${rel(guiIcon)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
