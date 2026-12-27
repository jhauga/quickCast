#!/usr/bin/env node
// Builds the printable case from hardware/case/remote-case.mjs.
// Usage:
//   node tools/case.mjs           check the fit, and that the STL files match the model
//   node tools/case.mjs --write   write the STL files and preview images
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import jscad from "@jscad/modeling";
import stl from "@jscad/stl-serializer";
import { KEYMAP_PATH, ROOT, readJson, rel } from "./lib/config.mjs";
import { renderPng } from "./lib/render3d.mjs";
import { PARAMS, checkLayout, layout, printable } from "../hardware/case/remote-case.mjs";

const CASE_DIR = join(ROOT, "hardware", "case");
export const FILES = { tray: join(CASE_DIR, "quickcast-tray.stl"), lid: join(CASE_DIR, "quickcast-lid.stl") };

export function stlBytes(geometry) {
  return Buffer.concat(stl.serialize({ binary: true }, geometry).map((part) => Buffer.from(part)));
}

// Every face of a part as triangles, for the preview images.
export function triangles(geometry) {
  return jscad.geometries.geom3.toPolygons(geometry).flatMap((polygon) => {
    const v = polygon.vertices;
    return v.slice(1, -1).map((_, i) => [v[0], v[i + 1], v[i + 2]]);
  });
}

export function check() {
  const ids = readJson(KEYMAP_PATH).buttons.map((b) => b.id);
  const errors = checkLayout(PARAMS, ids).map((e) => `case fit: ${e}`);
  const parts = printable(PARAMS);
  for (const [name, file] of Object.entries(FILES)) {
    if (!existsSync(file)) errors.push(`${rel(file)} is missing. Run: npm run case`);
    else if (!stlBytes(parts[name]).equals(readFileSync(file))) errors.push(`${rel(file)} does not match the model. Run: npm run case`);
  }
  return errors;
}

async function main(argv) {
  if (argv.includes("--write")) {
    const parts = printable(PARAMS);
    for (const [name, file] of Object.entries(FILES)) {
      writeFileSync(file, stlBytes(parts[name]));
      console.log(`wrote ${rel(file)}`);
    }
    for (const [name, geometry] of Object.entries(parts)) {
      const file = join(CASE_DIR, `preview-${name}.png`);
      writeFileSync(file, renderPng(triangles(geometry), { width: 900 }));
      console.log(`wrote ${rel(file)}`);
    }
  }
  const L = layout(PARAMS);
  const errors = check();
  if (errors.length) {
    console.error(`case: ${errors.length} problem(s)`);
    for (const message of errors) console.error(`  - ${message}`);
    return 1;
  }
  console.log(`case: OK (${L.outerWidth.toFixed(0)} x ${L.outerLength.toFixed(1)} x ${L.thickness.toFixed(1)} mm, everything fits, STL files match the model)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
