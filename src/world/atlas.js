import { farm } from "./pass.js";
import { MathUtils } from "three";
const { sin, cos, abs, max, min, PI } = Math;
const { smoothstep: s, lerp } = MathUtils;
export const extent = 155 * Math.sqrt(5);
export const river = (z) => lerp(-48 + sin(z * 0.036) * 8, -50, s(-z, 87, 131));

export const crossings = [-134, 148];
export const bridge = (x, z) =>
  crossings.some(
    (k) =>
      (abs(z - k) < 2.55 && abs(x - river(k)) < 16) ||
      (abs(x - river(k)) < 3.25 && z >= k && z < k + 7.55),
  );
export function deck(x, z) {
  const dx = x - river(z < 0 ? -134 : 148);
  return -12.6 + 2.85 * cos((dx * PI) / 32);
}
export const districts = [
  // x, z, elevation, half width, half length
  [-174, -134, 2, 70, 42],
  [118, -134, 7, 60, 41],
  [194, 148, 22, 55, 44],
  [-171, 148, 4, 66, 41],
  [12, 226, -12.6, 27, 42],
  [176, -238, 73, 39, 36],
  [-236, 22, 36, 40, 42],
];
export { stops } from "./stops.js";
export const streets = [
  [-246, -134, 181, -134],
  [-240, 148, 252, 148],
  [12, 86, 12, 270],
  [176, -245, 176, -134],
  [-236, -134, -236, -16],
  [-236, -16, -218, -16],
  [-218, -16, -218, 0],
  [-223, 0, -223, 20],
  [-236, 20, -223, 20],
  [-236, 20, -236, 148],
  [194, 0, 194, 192],
  [12, 0, 194, 0],
  [-223, 0, -71, 0],
  ...districts.slice(0, 4).flatMap(([x, z]) => [
    [x - 32, z - 42, x - 32, z + 42],
    [x + 32, z - 42, x + 32, z + 42],
    [x, z - 31, x, z + 42],
    [x - 48, z - 31, x + 48, z - 31],
    [x - 48, z + 31, x + 48, z + 31],
  ]),
  [12, -134, 12, -24],
  [12, 73, 12, 86],
  [176, -134, 176, 0],
];
export const ward = [];
for (const [i, [x, z]] of districts.entries()) {
  if (i < 4) {
    for (let j = -3; j <= 3; j++)
      if (j !== 0)
        for (let side of [-1, 1]) {
          const dx = Math.sign(j) * [0, 10, 22, 43][abs(j)];
          ward.push([
            x + dx,
            z + side * 10,
            side === 1 ? PI : 0,
            (i + j + 4 + (side === 1 ? 1 : 0)) % 4,
          ]);
          if (abs(j) < 3) ward.push([x + dx, z + side * 22, side === 1 ? 0 : PI, (i + j + 5) % 4]);
        }
    ward.push([x + (i === 2 ? 16 : 0), z - 40, 0, 4]);
  } else if (i === 4) {
    for (let j = -3; j <= 3; j++) ward.push([x + 10, z + j * 12, -PI / 2, j % 2 ? 1 : 2]);
  } else {
    ward.push([x, z - 14, 0, 5]);
    for (const side of [-1, 1]) {
      ward.push(
        [x + 23 * side, z - 12, (-side * PI) / 2, 4],
        [x + 23 * side, z + 9, (-side * PI) / 2, 2],
      );
    }
  }
}
// The cliff pagoda occupies a small walkable plateau above the gorge.
export const shrine = [-87, -174, 0, 4];
ward.push(shrine, ...farm);
export const outcrops = Array.from({ length: 48 }, (_, i) => {
  const outer = i >= 21,
    j = outer ? i - 21 : i;
  const angle = outer ? -0.83 + j * 0.103 : i * 2.39996;
  const r = outer ? 15.16 + 1.58 * sin(3 * j) : 10.38 + 1.61 * cos(angle * 4);
  const top = outer ? 14 + 7.31 * sin(j * 1.3) + 2.97 * cos(j * 2) : 22.4 + 2.58 * sin(i * 8.5);
  return {
    x: shrine[0] + r * cos(angle),
    z: shrine[1] + r * sin(angle),
    top,
    width: outer ? 2.7 + 0.91 * cos(j * 6.72) : 3.9,
    angle,
    outer,
  };
});
export function road(x, z) {
  let d = Infinity;
  for (let i = 0; i < streets.length; i++) {
    const a = streets[i];
    d = min(d, max(a[0] - x, x - a[2], a[1] - z, z - a[3]));
  }
  return d;
}
export function breadth(z) {
  return 5 + 14 * s(-z, 138, 184) + 35 * s(z, 156, 208) * (1 - s(z, 262, 320));
}
export function terrain(x, z, r, hills) {
  let y = -13 + hills * 0.58;
  if (r < 75) return y;
  // Fold the outer ridges into a series of stepped peaks, leaving open passes.
  const a = sin(0.035 * x + 0.011 * z) * cos(0.027 * z - 0.016 * x);
  const ribs = abs(sin(0.049 * x + 0.033 * z) * cos(0.023 * x - 0.034 * z));
  const crags = 1 - s(ribs, 0.04, 0.82);
  const ridge = abs(sin(x * 0.119 + z * 0.073 + 1.7 * a) * cos(z * 0.092 - x * 0.014));
  const gully = abs(cos(x * 0.18 - z * 0.132 + 2 * ridge) * sin(z * 0.29 + x * 0.22));
  const rise = s(r, 78, 302);
  y +=
    rise * (33 + 19 * a + crags * 10 + 5 * sin(0.103 * x + 0.073 * z)) +
    s(r, 230, 400) * (48 + 33 * a + 36 * crags + 9 * sin(0.064 * x + 0.043 * z)) +
    s(r, 360, 510) * 50 +
    s(r, 102, 330) * (12 * (0.55 - ridge) + 6 * (0.38 - gully) + 2.8 * sin(0.47 * x + 0.28 * z));
  for (const [cx, cz, h, w, l] of districts) {
    const d = max(abs(x - cx) - w, abs(z - cz) - l);
    if (d < 45) y = lerp(h, y, s(d, 0, 45));
  }
  const dx = abs(x - river(z)),
    b = breadth(z);
  if (dx < b + 52) y = lerp(-12.62, y, s(dx, b + 10, b + 52) * s(r, 75, 110) + (1 - s(r, 75, 110)));
  if (z < -143) {
    const k = abs(x + 50);
    const wall =
      s(k, 12, 29) * sin(x * 0.23 + sin(x * 0.45)) * 2.1 + 2.2 * s(k, 12, 29) * cos(x * 0.11);
    const terrace = 55 * s(-z + wall, 199, 208) + 37 * s(-z + wall, 227, 236);
    const shoulder = 1 - s(k, 51, 134);
    y = lerp(
      y,
      -12.6 +
        terrace +
        s(k, 18, 81) * (19 + 31 * crags + 26 * sin(x * 0.07) ** 2) +
        2 * hills * s(k, 16, 32),
      shoulder * s(-z, 155, 194) * (1 - s(-z, 263, 340)),
    );
  }
  if (z < -240 && dx < 32)
    y = lerp(
      y,
      80 + (1 - s(dx, 14, 27)) * 0.2,
      s(-z, 246, 278) * (1 - s(dx, 14, 29)) * (1 - s(-z, 280, 365)),
    );
  if (z < -149 && z > -199 && abs(x - shrine[0]) < 25) {
    const foot = Math.hypot(x - shrine[0], z - shrine[1]);
    const contour = foot + 1.41 * sin(x * 0.56 + z * 0.18) + 1.48 * cos(z * 0.61 - x * 0.32);
    y = lerp(26, y, s(contour, 10.36, 19.2));
  }
  return y;
}
// Rotate local wall and stair bounds with each house (including angled farms).
const walls = ward.map(([a, b, angle, type]) => ({
  a,
  b,
  c: cos(angle),
  s: sin(angle),
  w: type === 5 ? 10 : 4.9,
  d: type === 5 ? 6.85 : 4.3,
}));
export function footprint(x, z, pad = 0) {
  return walls.some(({ a, b, c, s, w, d }) => {
    const dx = x - a,
      dz = z - b;
    if (abs(dx) > 13 + pad || abs(dz) > 13 + pad) return false;
    const u = abs(dx * c - dz * s),
      v = dx * s + dz * c;
    return u < w + pad && v > -d - pad && v < d + pad + (u < w * 0.52 + pad ? 1.1 : 0);
  });
}
