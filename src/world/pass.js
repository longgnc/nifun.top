import { MathUtils } from "three";
const { smoothstep: s, lerp } = MathUtils;
const { sin, cos, abs, max, hypot } = Math;
export const seam = 368.27;
export const stream = (d) =>
  -50 + s(d, 300, 364) * (16 * sin((d - 350) * 0.049) + 7 * sin((d - 360) * 0.091));
export const bank = (d) => lerp(56 + sin(d * 0.047) * 12, stream(d), s(d, 235, 326));
export const farm = [
  [-92, 139, 1.7, 1],
  [-81, 158, 1.1, 0],
  [-69, 181, 1.45, 2],
  [-115, 171, 0.55, 3],
  [-107, 201, 0, 2],
  [3, 146, -1.3, 0],
  [18, 176, -0.7, 1],
  [-16, 212, -1.48, 2],
  [-4, 228, -1, 0],
  [-151, 235, 0, 4],
  [-96, 546, 0, 4],
  [46, 628, 0, 4],
].map(([x, d, a, k]) => [x, -seam - d, a, k]);
export const gates = [238, 339];
export const path = (x, d) =>
  Math.min(
    abs(x + 50 + 6 * sin(d * 0.049)),
    abs(d - 175 - sin(x * 0.06) * 7),
    abs(x - 56 + 0.7 * d + 6 * sin(d * 0.046)),
    abs(d - 214 + 0.24 * x),
  );
export function land(x, d) {
  const k = abs(x - stream(d)),
    side = abs(x + 50);
  const ripple =
    sin(x * 0.078 + d * 0.039) * cos(d * 0.086) +
    0.46 * sin(x * 0.16 - 0.12 * d) +
    0.18 * cos(x * 0.29 + d * 0.22);
  const ridge = abs(sin(x * 0.036 + d * 0.024) * cos(0.041 * d - 0.054 * x));
  const peak = 95 + 42 * (1 - ridge) + 14 * ripple + 19 * sin(0.039 * x - 0.023 * d);
  const hill = 31 + 2.3 * ripple + 1.9 * sin(d * 0.073) + 2 * sin(x * 0.06);
  let h = lerp(hill, peak, s(side + 11 * ripple, 102, 178));
  h = lerp(h, 104 + 0.1 * ripple - 7 * s(side, 9, 56), 1 - s(d, 66, 115));
  h = lerp(h, 94 + 6 * ripple, 1 - s(hypot(x + 151, d - 235), 9, 42));
  const gorge = s(d, 298, 355) * (1 - s(d, 524, 576));
  const wall = s(k + 1.3 * ripple, 14, 32);
  h = lerp(h, lerp(13.2 + 1.6 * ripple, peak + 9 * ripple, wall), gorge);
  h = lerp(h, peak + 19, s(d, 518, 602));
  h = lerp(
    h,
    17.5 + 1.1 * ripple,
    (1 - s(abs(x - bank(d)), 6, 12)) * s(d, 105, 134) * (1 - s(d, 516, 544)),
  );
  if (d > 469) {
    const folds =
      abs(sin(x * 0.123 + d * 0.071 + 1.3 * sin(d * 0.04))) + abs(sin(x * 0.37 - d * 0.161)) * 0.39;
    const shelf = s(d, 469, 558) * s(k, 21, 71);
    const spine = 11 * sin(x * 0.031 + d * 0.023) + 9 * cos(d * 0.058 - x * 0.018);
    h += shelf * (35 - 16 * folds + 8 * ripple + spine) * s(h, 72, 152);
    h += shelf * 5.4 * sin(x * 0.47 + d * 0.24 + sin(d * 0.072)) * cos(d * 0.32 - x * 0.22);
    h = Math.min(h, 204 + 4 * sin(x * 0.27 + d * 0.22));
  }
  for (const [u, z, , type] of farm) {
    const dist = max(abs(u - x), abs(d + z + seam));
    if (dist < 14) h = lerp(type === 4 ? (u === -151 ? 96 : 156) : 32, h, s(dist, 6, 14));
  }
  return h;
}
export function passHeight(x, z, edge) {
  const d = -z - seam;
  return d < 36 ? lerp(edge, land(x, d), s(d, 0, 36)) : land(x, d);
}
export const passStops = [
  ["金芒台", -50, -seam - 59, 0, -0.14, 107.5],
  ["秋原", -50, -seam - 172, 0, -0.15, 43],
  ["枫门", -50, -seam - 218, 0, -0.064],
  ["流丹林", -50, -seam - 272, 0, -0.065, 38],
  ["碧水峡", stream(382), -seam - 382, 0.32, -0.1, 30],
  ["天隙", stream(477), -seam - 477, -0.14, 0.28, 52],
  ["云海", -51, -seam - 504, 0, -0.083, 222],
];
// Time in seconds, distance north, rider height, camera tilt, roll and chase distance.
const keys = [
  [0, 58, 107.6, -0.12, 0, 1],
  [2, 61, 107.8, -0.12, 0, 1],
  [3.8, 76, 113, 0.14, 0, 1.14],
  [5, 91, 112, -0.29, 0, 1.32],
  [6.5, 115, 93, -0.88, -0.07, 1.44],
  [8, 143, 61, -0.51, 0.21, 1.37],
  [9.8, 182, 39, -0.13, 0.05, 1.28],
  [12, 228, 38, -0.035, 0, 1.19],
  [13.6, 254, 39, -0.08, 0.17, 1.04],
  [15.7, 290, 38, -0.06, -0.16, 1.04],
  [18.1, 332, 28, -0.1, 0.2, 1.06],
  [19.4, 355, 26, -0.14, -0.12, 1.08],
  [21.6, 387, 30, 0.06, -0.32, 1.04],
  [24, 425, 27, -0.12, 0.23, 1.04],
  [26.3, 461, 30, 0.06, -0.32, 1.02],
  [28, 485, 39, 0.48, 0, 1.02],
  [30, 502, 82, 1.01, 0, 1],
  [32, 508, 132, 1.04, 0, 1],
  [34, 512, 178, 0.94, 0, 1.04],
  [36, 525, 213, 0.36, 0, 1.15],
  [38, 553, 224, -0.08, -0.06, 1.36],
  [40, 579, 225, -0.053, -0.18, 1.85],
  [42.8, 615, 225, -0.042, 0, 2.26],
];
export const previewTime = keys.at(-1)[0];
export const directorTime = previewTime + 24;

// Shape-preserving cubic interpolation keeps both vertical and horizontal
// velocity continuous through the dive and the pull-up.
function sample(track, t) {
  const i = Math.max(
    1,
    track.findIndex((v) => v[0] >= t),
  );
  const a = track[i - 1],
    b = track[i],
    span = b[0] - a[0],
    u = MathUtils.clamp((t - a[0]) / span, 0, 1);
  function slope(j, k) {
    const v = track[j],
      p = track[j - 1],
      n = track[j + 1];
    if (!p || !n) return 0;
    const l = (v[k] - p[k]) / (v[0] - p[0]),
      r = (n[k] - v[k]) / (n[0] - v[0]);
    return l * r > 0 ? (2 * l * r) / (l + r) : 0;
  }
  return a.map(
    (v, k) =>
      lerp(v, b[k], u * u * (3 - 2 * u)) +
      span * u * (1 - u) * ((1 - u) * slope(i - 1, k) - u * slope(i, k)),
  );
}
export function route(t) {
  const [, d, y, pitch, bank, zoom] = sample(keys, MathUtils.clamp(t, 0, previewTime));
  return {
    x: stream(d),
    z: -seam - d,
    y,
    pitch,
    bank,
    zoom,
    yaw: lerp(
      -Math.atan((stream(d + 9) - stream(d - 3)) / 12),
      0.39 - 0.81 * s(t, 36, 42.8),
      0.81 * s(t, 33.8, 37.3),
    ),
  };
}
// The return loop clears the high ridges. Unwrapped yaw gives two right
// turns, settling into the exact initial hover without a teleport.
const end = route(previewTime);
const inbound = [
  [0, end.x, 615, 225, end.pitch, 0, end.zoom, end.yaw],
  [1.8, -25, 637, 227, -0.11, 0.36, 1.9, -1.08],
  [3.6, 21, 631, 230, -0.16, 0.46, 1.56, -2.08],
  [5.5, 53, 575, 221, -0.22, 0.16, 1.42, -3.02],
  [11, 46, 350, 193, -0.29, -0.06, 1.32, -3.24],
  [16, 35, 145, 161, -0.32, 0.09, 1.36, -3.24],
  [18.7, 12, 56, 141, -0.32, 0.41, 1.29, -3.68],
  [20.4, -24, 32, 126, -0.23, 0.38, 1.22, -4.85],
  [22.6, -49, 48, 112, -0.15, 0.14, 1.09, -6.08],
  [24, -50, 58, 107.6, -0.12, 0, 1, -2 * Math.PI],
];
export function directorRoute(t) {
  if (t <= previewTime) return route(t);
  const [, x, d, y, pitch, bank, zoom, yaw] = sample(
    inbound,
    Math.min(t, directorTime) - previewTime,
  );
  return { x, z: -seam - d, y, pitch, bank, zoom, yaw };
}
