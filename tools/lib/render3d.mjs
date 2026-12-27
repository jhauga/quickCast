// Draws a 3D part as a shaded PNG with a depth buffer, so nearer faces always hide
// farther ones. Used for the case preview images.
import { deflateSync } from "node:zlib";

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

export function encodePng(width, height, rgb) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB
  const rows = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    rows[y * (width * 3 + 1)] = 0;
    rgb.copy(rows, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// triangles: [[x, y, z], [x, y, z], [x, y, z]][] in millimetres.
export function renderPng(triangles, { width = 900, tiltDegrees = 55, turnDegrees = -30, background = [244, 248, 252] } = {}) {
  const tilt = (-tiltDegrees * Math.PI) / 180;
  const turn = (turnDegrees * Math.PI) / 180;
  const view = ([x, y, z]) => {
    const x1 = x * Math.cos(turn) - y * Math.sin(turn);
    const y1 = x * Math.sin(turn) + y * Math.cos(turn);
    return [x1, y1 * Math.cos(tilt) - z * Math.sin(tilt), y1 * Math.sin(tilt) + z * Math.cos(tilt)];
  };
  const viewed = triangles.map((t) => t.map(view));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of viewed) for (const p of t) {
    minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
  }
  const margin = 20;
  const scale = (width - 2 * margin) / (maxX - minX);
  const height = Math.ceil((maxY - minY) * scale + 2 * margin);
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i += 1) rgb.set(background, i * 3);
  const depth = new Float32Array(width * height).fill(-Infinity);
  const light = [0.35, -0.45, 0.82];
  const lightLength = Math.hypot(...light);
  const dark = [29, 63, 115];
  const bright = [206, 222, 242];

  for (const t of viewed) {
    const s = t.map(([x, y, z]) => [(x - minX) * scale + margin, height - margin - (y - minY) * scale, z]);
    const [a, b, c] = t;
    const n = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ];
    const nl = Math.hypot(...n);
    if (!nl) continue;
    const shade = Math.max(0.12, Math.abs(n[0] * light[0] + n[1] * light[1] + n[2] * light[2]) / (nl * lightLength));
    const colour = dark.map((d, k) => Math.round(d + (bright[k] - d) * shade));
    const area = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]);
    if (!area) continue;
    const x0 = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0])));
    const x1 = Math.min(width - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1])));
    const y1 = Math.min(height - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
    for (let py = y0; py <= y1; py += 1) {
      for (let px = x0; px <= x1; px += 1) {
        const x = px + 0.5, y = py + 0.5;
        const w0 = ((s[1][0] - x) * (s[2][1] - y) - (s[2][0] - x) * (s[1][1] - y)) / area;
        const w1 = ((s[2][0] - x) * (s[0][1] - y) - (s[0][0] - x) * (s[2][1] - y)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * s[0][2] + w1 * s[1][2] + w2 * s[2][2];
        const at = py * width + px;
        if (z <= depth[at]) continue;
        depth[at] = z;
        rgb.set(colour, at * 3);
      }
    }
  }
  return encodePng(width, height, rgb);
}
