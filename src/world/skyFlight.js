import * as T from "three";
import { floor, clearance, places } from "./valley.js";
import { airFloor, distance, deckY, walkway } from "./festival.js";

const { sin, cos, PI } = Math;
const { smoothstep, lerp } = T.MathUtils;
const V = T.Vector3,
  up = new V(0, 1, 0);
function random(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const zones = [
  [0, 0],
  [-144, -134],
  [130, -118],
  [-165, 143],
  [159, 154],
  [184, -42],
  [-32, -52],
  [20, 123],
  [165, -222],
  [-205, 22],
];
// A common clock gives all clients the same encounter and shot pattern.
export function encounter(clock) {
  const seed = Math.floor(clock / 89),
    t = clock - seed * 89 - random(seed) * 31;
  if (t < 0 || t >= 42) return null;
  const [x, z] = zones[Math.floor(random(seed + 433) * zones.length)];
  return {
    t,
    seed,
    x,
    z,
    heading: random(seed + 26) * PI * 2,
    dir: random(seed - 47) < 0.5 ? -1 : 1,
  };
}
export function routePoint(event, id, t, out = new V()) {
  const { seed, x, z, heading, dir } = event;
  const pass = (seed + id) % 2;
  const hover = smoothstep(t, 11, 16) * (1 - smoothstep(t, 21, 26));
  const sign = pass ? 1 : -1;
  const departure = 310 * (smoothstep(t, 35, 44) - 1 + smoothstep(t, -2, 6));
  const a = dir * (t * 0.385 - 0.91 * pass + (seed % 6));
  const lateral = 65 * cos(a) + departure;
  const depth = 46 * sin(2 * a) + sign * 14;
  const u = lerp(lateral, sign * 43 + sin(t * 0.98) * 6, hover);
  const v = lerp(depth, sign * 17 + cos(t * 0.67) * 9, hover);
  const X = x + cos(heading) * u - sin(heading) * v,
    Z = z + sin(heading) * u + cos(heading) * v;
  const base = airFloor(X, Z, clearance(X, Z));
  const Y =
    46 +
    sign * 10 +
    sin(t * 0.74 + id * 2) * 11 +
    Math.abs(departure) * 0.23 +
    Math.max(0, floor(x, z));
  const dive = Math.max(
    smoothstep(t, 5, 7) * (1 - smoothstep(t, 9, 11)),
    smoothstep(t, 26, 29) * (1 - smoothstep(t, 32, 35)),
  );
  out.set(X, Math.max(base + 12 + id * 4, lerp(Y, base + 10 + id * 6, dive)), Z);
  return out;
}
export function flightOrders(e) {
  const list = [];
  for (let i = 0; i < 12; i++) {
    const start = 3.4 + i * 2.94 + random(e.seed + i) * 0.54;
    const mode =
      i === 3
        ? "roof"
        : i === 8
          ? "strafe"
          : ["twin", "charge", "burst", "strafe", "roof"][Math.floor(random(e.seed * 13 + i) * 5)];
    const side = i < 4 ? e.seed % 2 : i < 8 ? i % 2 : 1 - (e.seed % 2);
    const count = { twin: 2, burst: 5, charge: 1, strafe: 5, roof: 2 }[mode];
    const site = places.reduce((a, b) =>
      Math.hypot(b[0] - e.x, b[1] - e.z) < Math.hypot(a[0] - e.x, a[1] - e.z) ? b : a,
    );
    list.push({ start, mode, side, count, site, bias: random(e.seed + i - 32) * 32 - 16 });
  }
  return list;
}
export function aimPoint(e, order, t, out) {
  const { mode, site, bias, side, start } = order;
  if (mode === "roof") return out.set(site[0] + (t - start) * 3, floor(site[0], site[1]), site[1]);
  if (mode === "strafe") {
    const x = e.x + bias + 27 * (t - start - 0.38),
      z = e.z + 12 - bias;
    return out.set(x, floor(x, z), z);
  }
  return routePoint(e, 1 - side, t + (mode === "charge" ? 0 : 0.21), out);
}

// Keep an immutable copy only of structural instances. Visibility compacts the
// render buffers in place, and a shot may also hit a roof outside the frustum.
export function structures() {
  const cells = new Map(),
    bounds = new T.Box3(),
    mat = new T.MeshBasicMaterial({ side: T.DoubleSide }),
    probe = new T.Mesh(undefined, mat);
  const key = (x, z) => x * 4096 + z;
  function add(geo, matrix) {
    if (!geo.boundingBox) geo.computeBoundingBox();
    bounds.copy(geo.boundingBox).applyMatrix4(matrix);
    if (bounds.max.y < bounds.min.y + 0.15) return;
    const row = { geo, matrix, box: bounds.clone() };
    for (let x = Math.floor(bounds.min.x / 16); x <= Math.floor(bounds.max.x / 16); x++)
      for (let z = Math.floor(bounds.min.z / 16); z <= Math.floor(bounds.max.z / 16); z++) {
        const k = key(x, z);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(row);
      }
  }
  function trace(a, b) {
    const dir = b.clone().sub(a),
      length = dir.length();
    const cast = new T.Raycaster(a, dir.normalize(), 0, length + 0.5);
    const p = new V(),
      seen = new Set(),
      hits = [];
    let hit = null;
    function above(d) {
      cast.ray.at(d, p);
      const level = distance(p.x, p.z) <= 49 || walkway(p.x, p.z) ? deckY : floor(p.x, p.z);
      return p.y - level;
    }
    for (let d = 0; d < length + 1.8 && d < cast.far + 1.8; d += 1.8) {
      const h = above(Math.min(d, length));
      if (h <= 0.01) {
        let l = Math.max(0, d - 1.8),
          r = Math.min(length, d);
        for (let j = 0; j < 9; j++) {
          const mid = (l + r) * 0.5;
          if (above(mid) > 0) l = mid;
          else r = mid;
        }
        if (r < cast.far) {
          cast.ray.at(r, p);
          const { x, z } = p;
          const normal =
            p.y === deckY
              ? up.clone()
              : new V(
                  floor(x - 0.3, z) - floor(x + 0.3, z),
                  0.6,
                  floor(x, z - 0.3) - floor(x, z + 0.3),
                ).normalize();
          hit = { point: p.clone(), normal, kind: "ground" };
          cast.far = r;
        }
      }
      const rows = cells.get(key(Math.floor(p.x / 16), Math.floor(p.z / 16)));
      if (!rows) continue;
      for (const row of rows) {
        if (seen.has(row) || !cast.ray.intersectsBox(row.box)) continue;
        seen.add(row);
        probe.geometry = row.geo;
        probe.matrixWorld.copy(row.matrix);
        hits.length = 0;
        probe.raycast(cast, hits);
        for (const h of hits)
          if (h.distance < cast.far) {
            cast.far = h.distance;
            const normal = h.face.normal
              .clone()
              .applyNormalMatrix(new T.Matrix3().getNormalMatrix(row.matrix));
            if (normal.dot(dir) > 0) normal.negate();
            hit = { point: h.point, normal, kind: "building" };
          }
      }
    }
    return hit ?? { point: b.clone(), normal: dir.negate(), kind: "air" };
  }
  return { add, trace };
}
