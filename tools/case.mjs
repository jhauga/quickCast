#!/usr/bin/env node
// Builds the printable case from hardware/case/remote-case.mjs.
// Usage:
//   node tools/case.mjs           check the fit, that the STL files match the model and are closed,
//                                 and that the print files were sliced from these STL files
//   node tools/case.mjs --write   write the STL files and preview images
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { KEYMAP_PATH, ROOT, readJson, rel } from "./lib/config.mjs";
import { renderPng } from "./lib/render3d.mjs";
import { PARAMS, checkLayout, layout, printable } from "../hardware/case/remote-case.mjs";

const CASE_DIR = join(ROOT, "hardware", "case");
export const FILES = {
  tray: join(CASE_DIR, "quickcast-tray.stl"),
  lid: join(CASE_DIR, "quickcast-lid.stl"),
  testPiece: join(CASE_DIR, "quickcast-test-piece.stl"),
};
const PREVIEWS = { tray: "preview-tray.png", lid: "preview-lid.png", testPiece: "preview-test-piece.png" };

// Every triangle of a part, as three [x, y, z] corners in the order Manifold gives them.
export function triangles(part) {
  const mesh = part.getMesh();
  const corner = (index) => {
    const at = mesh.triVerts[index] * mesh.numProp;
    return [mesh.vertProperties[at], mesh.vertProperties[at + 1], mesh.vertProperties[at + 2]];
  };
  const list = [];
  for (let t = 0; t < mesh.triVerts.length; t += 3) list.push([corner(t), corner(t + 1), corner(t + 2)]);
  return list;
}

// Binary STL: an 80-byte header, the triangle count, then each triangle's normal and corners.
export function stlBytes(part) {
  const list = triangles(part);
  const out = Buffer.alloc(84 + 50 * list.length);
  out.write("quickCast case, hardware/case/remote-case.mjs", 0, "ascii");
  out.writeUInt32LE(list.length, 80);
  list.forEach(([a, b, c], t) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const length = Math.hypot(...n) || 1;
    let at = 84 + 50 * t;
    for (const value of [...n.map((v) => v / length), ...a, ...b, ...c]) {
      out.writeFloatLE(value, at);
      at += 4;
    }
  });
  return out;
}

// Whether an STL file is closed: every edge, between two exact corner positions, is used
// once in each direction. Slicers need this to tell inside from outside.
export function openEdges(bytes) {
  const count = bytes.readUInt32LE(80);
  const key = (at) => `${bytes.readFloatLE(at)},${bytes.readFloatLE(at + 4)},${bytes.readFloatLE(at + 8)}`;
  const edges = new Map();
  for (let t = 0; t < count; t++) {
    const base = 84 + 50 * t + 12;
    const corners = [key(base), key(base + 12), key(base + 24)];
    for (let i = 0; i < 3; i++) {
      const from = corners[i];
      const to = corners[(i + 1) % 3];
      edges.set(`${from}>${to}`, (edges.get(`${from}>${to}`) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, uses] of edges) {
    const [from, to] = edge.split(">");
    if (uses !== 1 || edges.get(`${to}>${from}`) !== 1) open += 1;
  }
  return open;
}

// The print files record what each G-code file was sliced from. A G-code file is out of
// date once one of its STL files changes, and must not change itself: it is never edited
// by hand. Paths in the record are relative to the repository, except the G-code files,
// which are beside the record.
export const PRINT_RECORDS = [join(CASE_DIR, "print", "ender-3-v3-se-pla", "print-files.json")];

export function checkPrintFiles(records = PRINT_RECORDS, root = ROOT) {
  const sha = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");
  const errors = [];
  for (const record of records) {
    if (!existsSync(record)) {
      errors.push(`${rel(record)} is missing`);
      continue;
    }
    const data = JSON.parse(readFileSync(record, "utf8"));
    for (const entry of data.files) {
      const gcode = join(dirname(record), entry.gcode);
      if (!existsSync(gcode)) {
        errors.push(`${rel(gcode)} is missing`);
        continue;
      }
      if (sha(gcode) !== entry.sha256) errors.push(`${rel(gcode)} is not the file the slicer wrote. Slice it again, as docs/developers.md says under Print files`);
      for (const source of entry.madeFrom) {
        const stl = join(root, source.stl);
        if (!existsSync(stl) || sha(stl) !== source.sha256) {
          errors.push(`${rel(gcode)} was sliced from an older ${source.stl}. Slice it again, as docs/developers.md says under Print files`);
        }
      }
    }
  }
  return errors;
}

export async function check() {
  const ids = readJson(KEYMAP_PATH).buttons.map((b) => b.id);
  const errors = checkLayout(PARAMS, ids).map((e) => `case fit: ${e}`);
  const parts = await printable(PARAMS);
  for (const [name, file] of Object.entries(FILES)) {
    if (!existsSync(file)) {
      errors.push(`${rel(file)} is missing. Run: npm run case`);
      continue;
    }
    const saved = readFileSync(file);
    if (!stlBytes(parts[name]).equals(saved)) errors.push(`${rel(file)} does not match the model. Run: npm run case`);
    const open = openEdges(saved);
    if (open) errors.push(`${rel(file)} is not closed: ${open} edges are not shared by exactly two triangles`);
  }
  errors.push(...checkPrintFiles().map((e) => `print files: ${e}`));
  return errors;
}

async function main(argv) {
  if (argv.includes("--write")) {
    const parts = await printable(PARAMS);
    for (const [name, file] of Object.entries(FILES)) {
      writeFileSync(file, stlBytes(parts[name]));
      console.log(`wrote ${rel(file)}`);
    }
    for (const [name, png] of Object.entries(PREVIEWS)) {
      const file = join(CASE_DIR, png);
      writeFileSync(file, renderPng(triangles(parts[name]), { width: 900 }));
      console.log(`wrote ${rel(file)}`);
    }
  }
  const L = layout(PARAMS);
  const errors = await check();
  if (errors.length) {
    console.error(`case: ${errors.length} problem(s)`);
    for (const message of errors) console.error(`  - ${message}`);
    return 1;
  }
  console.log(`case: OK (${L.outerWidth.toFixed(0)} x ${L.outerLength.toFixed(1)} x ${L.thickness.toFixed(1)} mm, everything fits, STL files match the model and are closed, G-code files match their STL files)`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
