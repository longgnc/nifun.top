// Bake the static relief once. Run node tools/garden/chart.mjs with FFmpeg on PATH.
import { execFileSync } from "node:child_process";
import { height, blocked } from "../../src/world/valley.js";
import { forestLayout, northernTrees, random } from "../../src/world/grove.js";
import { extent, river, breadth } from "../../src/world/atlas.js";
import { seam, bank, path } from "../../src/world/pass.js";
import { north, length } from "../../src/world/mapView.js";

const w = 1536,
  h = 3072;
const raster = Buffer.alloc(w * h * 3);
const levels = new Float32Array(w * h);
const rand = random(621);
const { sin, cos, min, max, abs } = Math;
const smooth = (t) => {
  t = max(0, min(1, t));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, k) => a + (b - a) * k;
// Fine rock and canopy grain below the scene's terrain sampling interval.
function hash(i, j) {
  let v = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  v = Math.imul(v ^ (v >>> 13), 1274126177);
  return ((v ^ (v >>> 16)) >>> 0) / 4294967296 - 0.5;
}
function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z),
    s = smooth(x - a);
  return mix(
    mix(hash(a, b), hash(a + 1, b), s),
    mix(hash(a, b + 1), hash(a + 1, b + 1), s),
    smooth(z - b),
  );
}
const xAt = (i) => ((i / w) * 2 - 1) * extent,
  zAt = (j) => north + (j / h) * length;
for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) levels[j * w + i] = height(xAt(i), zAt(j));
for (let j = 0; j < h; j++) {
  const z = zAt(j),
    d = -z - seam;
  const bend = d > 0 ? bank(d) : river(z);
  for (let i = 0; i < w; i++) {
    const x = xAt(i),
      k = j * w + i,
      y = levels[k],
      idx = k * 3;
    const dx = levels[k + 2] - levels[k - 2] || 0,
      dz = levels[k + 2 * w] - levels[k - 2 * w] || 0;
    const slope = Math.hypot(dx, dz);
    const tint =
      sin(x * 0.068 + sin(z * 0.137)) * cos(z * 0.037) + sin(0.086 * z + x * 0.121) * 0.5;
    const crags =
      noise(x / 48, z / 48) * 0.58 +
      noise(x / 21, z / 21) * 0.39 +
      noise(x / 7, z / 7) * 0.28 +
      noise(x / 2.4, z / 2.4) * 0.16;
    const high = smooth((y - 51) / 72);
    const light = (0.7 * dz + 0.48 * dx + 1.28) / Math.sqrt(3.25 + slope * slope);
    const rock = smooth(slope * 0.12 + high * 0.68 + crags * 0.7 + 0.08 + tint * 0.05),
      fall = smooth((d + 60) / 220);
    const terrain = sin(z * 0.023 - x * 0.04) * sin(x * 0.071 + sin(z * 0.04)) + tint * 0.42;
    const grain = (rand() - 0.5) * 11;
    const meadows = [
      76 + fall * 69 + terrain * 17,
      106 + fall * 10 + terrain * 14,
      79 - fall * 26 + terrain * 7,
    ];
    const cliff = [126 + fall * 6, 138 - fall * 5, 123 - fall * 6];
    const banks = abs(x - bend);
    const coast =
      d > 0
        ? min(
            (19.94 - y) * 2,
            10 + 7 * smooth((d - 246) / 94) - banks,
            (d - 110) * 0.33,
            (547 - d) * 0.35,
          )
        : min(
            breadth(z) - banks,
            19 -
              Math.hypot(min(0, z + 274), x + 50) * smooth((-z - 260) / 14) +
              80 * smooth((z + 272) / 14),
          ) +
          2 * crags;
    const wet = smooth((coast + 0.7 + tint * 0.3) / 1.1);
    const shoal = 1 - smooth(coast / 6);
    const trail = d > 68 && d < 323 && abs(x + 50) < 108 ? smooth((1.8 - path(x, d)) / 0.8) : 0;
    const water = [43 + shoal * 43, 101 + shoal * 38, 112 + shoal * 27];
    const ridge = y > 8 && y % 20 < 0.8 ? 9 : 0;
    for (let n = 0; n < 3; n++) {
      const land =
        mix(meadows[n], cliff[n], rock) +
        (31 - high * 19) * (light - 0.63) +
        ridge +
        crags * 48 +
        high * 11 +
        smooth((d - 455) / 72) * smooth((y - 144) / 49) * ([96, 89, 97][n] + light * 18);
      raster[idx + n] = max(
        0,
        min(255, mix(mix(land, [192, 153, 99][n], trail), water[n] + terrain * 4, wet) + grain),
      );
    }
  }
}
const trees = forestLayout(height, blocked, []);
northernTrees(trees, height, blocked);
for (const [type, points] of trees.entries())
  for (const [x, z, size] of points) {
    const u = ((x / extent + 1) * w) / 2,
      v = ((z - north) * h) / length;
    const r = ((type < 2 ? 3.3 : 2.2) * size * w) / (extent * 2);
    const palette = type % 2 ? [39, 74, 59] : z < -seam ? [175, 78, 39] : [147, 83, 44];
    const shift = rand() * 24;
    for (let i = Math.floor(u - r * 1.5); i < u + r * 1.4; i++)
      for (let j = Math.floor(v - r * 1.6); j < v + r * 1.3; j++) {
        if (i < 0 || j < 0 || i >= w || j >= h) continue;
        const a = (i - u) / r,
          b = (j - v) / r;
        const rad = a * a + b * b;
        const shadow = smooth(1.4 - (a + 0.32) ** 2 - (b + 0.5) ** 2) * 0.47;
        const crown = smooth((1 - rad + rand() * 0.36) * 3) * 0.87;
        const highlight = (a + b) * 10 + shift + rand() * 12;
        const index = (j * w + i) * 3;
        for (let n = 0; n < 3; n++)
          raster[index + n] = mix(raster[index + n] * (1 - shadow), palette[n] + highlight, crown);
      }
  }
execFileSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "rawvideo",
    "-pix_fmt",
    "rgb24",
    "-s",
    w + "x" + h,
    "-i",
    "pipe:0",
    "-frames:v",
    "1",
    "-c:v",
    "libwebp",
    "-quality",
    "87",
    "src/assets/garden/chart.webp",
  ],
  { input: raster },
);
