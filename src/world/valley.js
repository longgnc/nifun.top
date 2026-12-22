import { festivalIsland } from "./festivalIsland.js";
import { passHeight, seam, gates, stream } from "./pass.js";
import { autumn } from "./autumn.js";
import { bankGarden } from "./riparian.js";
import { burnish } from "./goldsmith.js";
import { planks } from "./masonry.js";
import { bakeHorizon } from "./relief.js";
import { mineralField, rockSurface, paving, townFinishes } from "./surfaces.js";
import {
  districts,
  shrine,
  outcrops,
  river,
  breadth,
  terrain,
  road,
  bridge,
  deck,
  ward,
  footprint,
} from "./atlas.js";
import { buildTowns, tiles, eaveCaps } from "./towns.js";
import { cascades } from "./cascades.js";
export { river } from "./atlas.js";
import { understory } from "./understory.js";
import * as T from "three";
import { grove, random, wind } from "./grove.js";
const { abs, sin, cos, hypot, PI } = Math;
const smooth = T.MathUtils.smoothstep;
export const pool = (x, z) =>
  hypot((x - 1) / 6.4, (z - 8.45) / 3.49) + 0.038 * sin(x * 2 + z) + 0.03 * sin(z * 3);
function natural(x, z) {
  if (z < -seam) return passHeight(x, z, z > -seam - 36 ? height(x, -seam) : 0);
  const r = hypot(x, z);
  const bank = abs(x - river(z));
  const hills =
    sin(z * 0.14 + x * 0.13) * 0.76 +
    1.1 * sin(z * 0.05) * cos(x * 0.12) +
    0.37 * cos(z * 0.28 + x * 0.25);
  const terrace = 1 - smooth(r, 14, 42);
  return (
    terrain(x, z, r, hills) * (1 - terrace) -
    4.3 * (1 - smooth(bank, breadth(z), breadth(z) + 6)) -
    0.83 * (1 - smooth(pool(x, z), 0.85, 1.07))
  );
}
export const spires = [];
export const places = [];
const stones = Array.from({ length: 11 }, (_, i) => [
  2.42 + i * 0.228 + sin(i * 1.8) * 0.174,
  5.37 + i * 0.57,
]);
export const trunks = [
  [6.99, 4.21],
  [-6, -1],
  [7, -7],
  [-7.8, 4.7],
  [-5, 11],
  [9, 1],
];
export const towers = [
  [42, -32],
  [-84, 17],
  [42, 64],
];
// Reserve the entire eave, not just the origin. The bank falls away over six metres.
const sites = towers.map(([x, z]) => [x, z, 6.41]);
function house(x, z, a, k) {
  const r = 5.25 * k;
  for (let v = z - r; v <= z + r + 0.25; v += 0.25)
    if (abs(x - river(v)) < breadth(v) + 6 + r + 0.35) return;
  if (sites.some(([u, v, w]) => Math.max(abs(x - u), abs(z - v)) < w + r + 0.5)) return;
  sites.push([x, z, r]);
  places.push([x, z, a, k]);
}
for (let i = -5; i <= 5; i++) {
  if (i === 0) continue;
  for (let side of [-1, 1]) {
    const z = i * 13;
    house(river(z) + side * 19, z, (-side * PI) / 2, 0.75 + ((i + 5) % 3) * 0.09);
  }
}
for (const x of [-90, -76, -42, -28, -10, 3, 16, 29, 42])
  for (const s of [-1, 1]) house(x, 54 + s * 10, s > 0 ? PI : 0, 0.9);
// Blend short terraces into the hillside. Index by row for terrain and map sampling.
const rows = new Map();
for (const [x, z, r] of sites) {
  const pad = { x, z, r, h: Math.max(-13.95, natural(x, z)) };
  for (let j = Math.floor(z - r - 3); j <= z + r + 3; j++) {
    if (!rows.has(j)) rows.set(j, []);
    rows.get(j).push(pad);
  }
}
export function height(x, z) {
  const h = natural(x, z);
  if (x < -101 || x > 53) return h;
  const row = rows.get(Math.floor(z));
  if (!row) return h;
  let nearest = 3,
    base = h;
  for (const site of row) {
    const gap = Math.max(abs(x - site.x), abs(z - site.z)) - site.r;
    if (gap < nearest) {
      nearest = gap;
      base = site.h;
    }
  }
  return T.MathUtils.lerp(base, h, smooth(nearest, 0, 3));
}
export const blocked = (x, z) =>
  (z > 10 && z < 25 && abs(x) < 6) ||
  road(x, z) < 3.3 ||
  footprint(x, z, 2.5) ||
  (z < -151 && abs(x + 50) < 25) ||
  sites.some(([a, b, r]) => Math.max(abs(x - a), abs(z - b)) < r + 2.5) ||
  abs(z) < 2 ||
  abs(z - 54) < 2 ||
  abs(abs(x - river(z)) - 11) < 1.8;
export function floor(x, z) {
  if (z < -seam) return Math.max(20, height(x, z));
  if (bridge(x, z)) return deck(x, z);
  if (z > 4.8 && z < 11.7 && stones.some(([a, b]) => hypot(x - a, z - b) < 0.51)) return 0.08;
  if (abs(x) < 5 && abs(z) < 3.8) return 0.53;
  if (abs(x - 0.8) < 1.67 && z > 3.8 && z < 4.6) return 0.14 * Math.ceil((4.6 - z) / 0.29);
  if (abs(z) < 1.48 && abs(x + 48) < 13) return -12.7 + 1.65 * cos(((x + 48) * PI) / 26);
  return Math.max(height(x, z) + (hypot(x, z) > 18 && road(x, z) < 2.29 ? 0.046 : 0), -14.4);
}
const courtFixtures = districts
  .slice(5)
  .flatMap(([x, z]) =>
    [-1, 1].flatMap((side) =>
      Array.from({ length: 4 }, (_, i) => [x + side * 3.49, z + 1.61 + i * 8.03]),
    ),
  );
// Neighbourhood buckets keep collision queries independent of total forest size.
const props = new Map();
const cell = (i, j) => i + 1024 * j;
function register(x, z, r) {
  const item = { x, z, r2: r * r };
  for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++)
    for (let j = Math.floor((z - r) / 4); j <= Math.floor((z + r) / 4); j++) {
      const key = cell(i, j);
      if (!props.has(key)) props.set(key, []);
      props.get(key).push(item);
    }
}
export function solid(x, z) {
  if (
    props
      .get(cell(Math.floor(x / 4), Math.floor(z / 4)))
      ?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < p.r2)
  )
    return true;
  if (z < -seam) {
    const d = -z - seam;
    return (
      height(x, z) < 20 ||
      footprint(x, z) ||
      gates.some((k) => abs(k - d) < 1 && abs(abs(x - stream(k)) - 9) < 1)
    );
  }
  if (bridge(x, z)) {
    const center = z < 0 ? -134 : 148,
      dx = abs(x - river(center)),
      dz = z - center;
    return abs(dz) > 2.03 && !(dz > 0 && dz < 7 && dx < 2.58);
  }
  if (abs(x + 48) < 13 && abs(abs(z) - 1.41) < 0.41) return true;
  if (z < -190 && z > -285 && abs(x + 50) < 18) return true;
  if (z < -165 && spires.some(([a, b, , r]) => hypot(x - a, z - b) < r)) return true;
  if (
    hypot(x - shrine[0], z - shrine[1]) < 23 &&
    outcrops.some((p) => hypot(x - p.x, z - p.z) < p.width * 1.12 && height(x, z) < p.top + 0.25)
  )
    return true;
  if (footprint(x, z)) return true;
  if (courtFixtures.some(([u, v]) => hypot(x - u, z - v) < 0.59)) return true;
  if (pool(x, z) < 0.99 && floor(x, z) < 0) return true;
  if (trunks.some(([a, b]) => hypot(x - a, z - b) < 0.55)) return true;
  if (height(x, z) < -14.55 && abs(z) > 1.5) return true;
  if (
    abs(x) < 4.98 &&
    abs(z) < 3.12 &&
    (abs(x) > 4.51 ||
      z < -2.66 ||
      (z > 2.67 && ((x < 0.2 && (x > -3.35 || x < -4.55)) || x > 2.98)))
  )
    return true;
  return sites.some(([a, b, r]) => Math.max(abs(x - a), abs(z - b)) < r * 0.86 + 0.32);
}

function ground(scene, rock, soft, field) {
  const grid = [];
  for (let i = -225; i <= 225; i += soft ? 3 : 1) {
    const k = abs(i);
    grid.push(
      Math.sign(i) *
        (k <= 54
          ? k * 0.315
          : k <= 103
            ? 17.01 + (k - 54) * 1.34
            : k <= 205
              ? 82.67 + (k - 103) * 2.8
              : 368.27 + (k - 205) * 10),
    );
  }
  const n = grid.length,
    geo = new T.PlaneGeometry(1, 1, n - 1, n - 1);
  const colors = [];
  grid.forEach((raw, j) =>
    grid.forEach((x, i) => {
      const z = Math.max(-seam, raw),
        y = height(x, z),
        k = j * n + i;
      geo.attributes.position.setXYZ(k, x, y, z);
      geo.attributes.uv.setXY(k, x / 8, z / 8);
      const r = hypot(x, z),
        rough = sin(x * 0.79 + z) * sin(x * 0.59 - z * 1.11) * 0.08 + sin(x * 2.8 + z * 4) * 0.045;
      const path = Math.min(
        road(x, z),
        abs(x) < 80 ? abs(z) : Infinity,
        abs(x) < 55 ? abs(z - 54) : Infinity,
        abs(z) < 106 ? abs(abs(x - river(z)) - 11) : Infinity,
      );
      const sand = 1 - smooth(r + rough * 6, 10.5, 15);
      const col = new T.Color(0x858242).lerp(
        new T.Color(0x59572c),
        0.38 + 0.32 * sin(x * 0.35 + z * 0.17) + rough,
      );
      col.lerp(new T.Color(0xc3a072), 1 - smooth(path + rough, 1, 1.55));
      col.lerp(new T.Color(0xffe0b9), sand);
      if (pool(x, z) < 1.09) col.lerp(new T.Color(0x536747), 1 - smooth(pool(x, z), 0.87, 1.09));
      col.lerp(new T.Color(0x77994f), smooth(r, 34, 150) * (0.62 + 0.26 * sin(x * 0.2 + z * 0.14)));
      col.lerp(new T.Color(0x587672), smooth(y, 18, 126) * (0.78 + rough));
      col.lerp(new T.Color(0xabbb96), smooth(y, 95, 174));
      col.lerp(new T.Color(0xcab586), smooth(r, 47, 82) * (1 - smooth(path + rough, 1.6, 3)));
      colors.push(...col.multiplyScalar(1.35 + rough).toArray());
    }),
  );
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const shade = new T.Color(),
    rocky = new T.Color(0x516b72);
  for (let j = 0; j < geo.attributes.position.count; j++) {
    const slope = 1 - geo.attributes.normal.getY(j);
    const y = geo.attributes.position.getY(j);
    if (slope > 0.09 && y > 1) {
      shade
        .fromBufferAttribute(geo.attributes.color, j)
        .lerp(rocky, 0.88 * smooth(slope, 0.09, 0.53));
      geo.attributes.color.setXYZ(j, shade.r, shade.g, shade.b);
    }
  }
  bakeHorizon(geo, grid);
  const material = new T.MeshLambertMaterial({ vertexColors: true, map: rock });
  rockSurface(material, field, true);
  const mesh = new T.Mesh(geo, material);
  mesh.name = "Valley";
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export async function valley(scene, time, rock, trees, relief, branches, yieldUI, soft) {
  const rand = random(55);
  const field = mineralField();
  scene.userData.mineralField = field;
  ground(scene, rock, soft, field);
  await yieldUI();
  understory(scene, time, height, pool, blocked);
  await yieldUI();
  props.clear();
  await grove(scene, time, height, blocked, trees, relief, branches, yieldUI, spires, register);
  await yieldUI();
  const box = new T.BoxGeometry(),
    round = new T.CylinderGeometry(1, 1, 1, 12);
  const cone = new T.CylinderGeometry(0.35, 1, 1, 4, 1, false, PI / 4);
  const stone = new T.IcosahedronGeometry(1, 3);
  const pos = stone.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const f =
      1 +
      0.125 * sin(x * 5 + z * 2) * cos(y * 4) +
      0.07 * sin(z * 7 + y * 6) +
      0.03 * sin(x * 16 - z * 11);
    pos.setXYZ(i, x * f, y * f, z * f);
  }
  const normals = stone.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const normal = new T.Vector3(
      x - 0.2 * cos(x * 5 + z * 2),
      y + 0.12 * sin(y * 4),
      z - 0.13 * cos(z * 7 + y * 6),
    ).normalize();
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  const materials = {
    paving: paving(field, scene.userData.daylight),
    cliff: rockSurface(new T.MeshLambertMaterial({ vertexColors: true }), field, false),
    stone: new T.MeshStandardMaterial({
      map: rock,
      bumpMap: rock,
      bumpScale: 0.28,
      roughness: 0.88,
    }),
    ...townFinishes(field, scene.userData.daylight, time),
    ceramic: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    metal: burnish(new T.MeshStandardMaterial({ metalness: 0.41, roughness: 0.29 }), 0.41),
    rim: new T.MeshLambertMaterial({ side: T.DoubleSide }),
    plain: new T.MeshLambertMaterial(),
    glow: new T.MeshBasicMaterial(),
    petals: wind(
      new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
      time,
      0.034,
    ),
    grass: wind(new T.MeshLambertMaterial({ side: T.DoubleSide }), time, 0.16),
  };
  const batches = new Map(),
    obj = new T.Object3D();
  function put(g, m, c, x, y, z, w, h, d, ry = 0, rz = 0) {
    const key = g.id + m;
    if (!batches.has(key)) batches.set(key, { g, m, items: [] });
    obj.position.set(x, y, z);
    obj.rotation.set(0, ry, rz, "YXZ");
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    batches.get(key).items.push([obj.matrix.clone(), new T.Color(c)]);
  }
  const blade = new T.BufferGeometry();
  const blades = [];
  for (let i = 0; i < 15; i++) {
    const a = rand() * PI * 2,
      l = 0.3 + rand() * 0.72,
      x = 0.3 * sin(a),
      z = 0.3 * cos(a);
    blades.push(
      x - 0.05,
      0,
      z,
      x + 0.05,
      0,
      z,
      x * 2,
      l * 0.65,
      z * 2,
      x + 0.05,
      0,
      z,
      x * 2,
      l * 0.65,
      z * 2,
      x * 2.6,
      l,
      z * 2.6,
    );
  }
  blade.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  blade.computeVertexNormals();
  for (let i = 0; i < 3400; i++) {
    const x = (rand() - 0.5) * 128,
      z = (rand() - 0.5) * 128,
      y = height(x, z);
    if (blocked(x, z) || y < -14 || hypot(x, z) < 16) continue;
    const h = 0.31 + rand() * 0.96;
    put(blade, "grass", i % 3 ? 0xa69b39 : 0xe3c476, x, y - 0.05, z, h, h, h, rand() * 6);
  }
  function boulder(x, z, r) {
    register(x, z, r * 0.89 + 0.24);
    const y = height(x, z);
    put(
      stone,
      "stone",
      rand() > 0.5 ? 0xb8aba3 : 0x96897e,
      x,
      y + 0.05,
      z,
      r,
      r * 0.63,
      r * 0.82,
      x,
    );
    for (let i = 0; i < 6; i++) {
      const a = rand() * 6.28,
        b = x + cos(a) * r,
        c = z + sin(a) * r,
        s = 0.18 + rand() * 0.58;
      put(stone, "stone", i % 2 ? 0x98ab31 : 0x778322, b, height(b, c), c, s, s * 0.53, s, x);
    }
  }
  for (let i = 0; i < 29; i++) {
    const a = (i * PI * 2) / 29;
    if (abs(cos(a)) < 0.41 || (sin(a) > 0.36 && cos(a) > 0)) continue;
    boulder(1 + 6.42 * cos(a), 8.45 + 3.51 * sin(a), 0.27 + rand() ** 2 * 1.12);
  }
  for (const data of [
    [-6.5, 6.3, 1.6],
    [7.6, 4.4, 1.49],
    [-8, 4, 1.1],
    [-4, 10.1, 0.92],
    [6, 11, 0.34],
    [-4.5, 4.1, 0.57],
  ])
    boulder(...data);
  for (let i = 0; i < 78; i++) {
    const x = rand() * 42 - 21,
      z = rand() * 42 - 21;
    if (hypot(x, z) < 13 || (z > 6 && z < 26 && x > -7 && x < 18) || blocked(x, z)) continue;
    boulder(x, z, 0.4 + rand() * 1.69);
  }
  for (const [x, z] of stones) put(stone, "stone", 0xa28973, x, -0.06, z, 0.38, 0.17, 0.32, z);
  function lantern(x, z, s) {
    register(x, z, 0.4 * s + 0.26);
    const y = height(x, z);
    for (const [a, r, h] of [
      [0.09, 0.41, 0.22],
      [0.24, 0.31, 0.14],
      [0.59, 0.145, 0.68],
      [0.92, 0.375, 0.13],
      [1.04, 0.31, 0.12],
      [1.56, 0.42, 0.1],
      [1.8, 0.09, 0.19],
    ]) {
      put(round, "stone", 0xe2d5c0, x, y + a * s, z, r * s, h * s, r * s);
    }
    put(cone, "stone", 0xd9c9b5, x, y + 1.69 * s, z, 0.65 * s, 0.23 * s, 0.65 * s);
    put(box, "glow", 0xffda87, x, y + 1.31 * s, z, 0.32 * s, 0.48 * s, 0.32 * s);
    for (let u of [-1, 1])
      for (let v of [-1, 1])
        put(
          box,
          "wood",
          0x57372a,
          x + u * 0.19 * s,
          y + 1.32 * s,
          z + v * 0.19 * s,
          0.062 * s,
          0.47 * s,
          0.062 * s,
        );
  }
  lantern(5.72, 5.92, 0.95);
  lantern(-4, 4.42, 0.69);
  for (let i = -7; i <= 7; i++) if (abs(i) > 1) lantern(i * 7, 1.72, 0.86);
  for (let i = 0; i < 47; i++) {
    const x = -5.6 - i * 1.33;
    if (abs(x + 48) < 13) continue;
    put(
      box,
      "stone",
      0xc5b59d,
      x,
      height(x, 0) - 0.1,
      0,
      1.3,
      0.35,
      2.6,
      0,
      Math.atan((height(x + 0.6, 0) - height(x - 0.6, 0)) / 1.2),
    );
  }
  const red = 0xa63516;
  const smallBoard = planks();
  for (let i = -32; i <= 32; i++) {
    const u = i * 0.4,
      x = u - 48,
      y = floor(x, 0);
    const angle = Math.atan((floor(x + 0.1, 0) - floor(x - 0.1, 0)) * 5);
    put(smallBoard, "timber", 0xbe8052, x, y - 0.14, 0, 0.398, 0.28, 3, 0, angle);
    for (const s of [-1, 1]) {
      for (const h of [-0.26, 0.41, 0.89])
        put(box, "plain", red, x, y + h, s * 1.41, 0.44, 0.1, 0.1, 0, angle);
      if (i % 4 === 0) {
        put(box, "plain", red, x, y + 0.31, s * 1.41, 0.15, 1.42, 0.15);
        put(round, "plain", 0x31292a, x, y + 1.08, s * 1.41, 0.124, 0.15, 0.124);
      }
    }
  }
  const roof = tiles(24),
    ends = eaveCaps();
  roof.userData = { range: 240, detail: 43, proxy: tiles(12) };
  for (const [x, z, a, s] of [...places, ...towers.map(([x, z]) => [x, z, 0, 1.22])]) {
    const y = height(x, z),
      levels = s === 1.22 ? 5 : rand() > 0.58 ? 2 : 1;
    const part = (g, m, c, u, h, v, w, l, d) => {
      put(
        g,
        m,
        c,
        x + (u * cos(a) + v * sin(a)) * s,
        y + h * s,
        z + (v * cos(a) - u * sin(a)) * s,
        w * s,
        l * s,
        d * s,
        a,
      );
    };
    part(box, "stone", 0xa69a88, 0, -0.52, 0, 8.5, 1.84, 8.5);
    for (let j = 0; j < levels; j++) {
      const r = 3.7 - j * 0.37,
        h = j * 3.4;
      part(box, "plain", levels === 5 ? 0x9d391b : 0xf0dbb9, 0, h + 1.87, 0, r * 2, 3.04, r * 2);
      part(box, "wood", 0x63321b, 0, h + 0.31, 0, r * 2 + 0.66, 0.25, r * 2 + 0.66);
      for (const b of [-1, 1]) {
        part(box, "screen", j === 0 ? 0xb37645 : 0xf2ae55, 0, h + 1.95, b * r, r * 1.8, 1.62, 0.04);
        part(box, "screen", j === 0 ? 0xac7250 : 0xffb864, b * r, h + 1.95, 0, 0.04, 1.62, r * 1.8);
        for (let k = -6; k <= 6; k++) {
          part(box, "wood", 0x75381a, (r * k) / 6, h + 1.9, b * (r + 0.04), 0.128, 3.03, 0.16);
          part(box, "wood", 0x75381a, b * (r + 0.04), h + 1.9, (r * k) / 6, 0.16, 3.03, 0.128);
        }
        for (const t of [1.15, 1.9, 2.8, 3.05]) {
          part(box, "wood", 0x603221, 0, h + t, b * (r + 0.04), 2 * r, 0.11, 0.19);
          part(box, "wood", 0x603221, b * (r + 0.04), h + t, 0, 0.19, 0.11, 2 * r);
        }
      }
      if (levels !== 5) {
        part(box, "wood", 0x34231d, 0, h + 1.46, r + 0.14, 1.52, 2.38, 0.13);
        for (const side of [-1, 1]) {
          part(round, "glow", 0xdf5123, side * 1.34, h + 2.36, r + 0.58, 0.245, 0.64, 0.245);
          for (let i = -3; i <= 3; i++) {
            part(
              box,
              "wood",
              0x713825,
              (i * r) / 3,
              h + 0.81,
              side * (r + 0.64),
              0.096,
              0.914,
              0.096,
            );
          }
          part(box, "wood", 0x9b4925, 0, h + 1.26, side * (r + 0.64), 2 * r + 0.44, 0.125, 0.12);
          part(box, "wood", 0x803216, 0, h + 0.44, side * (r + 0.53), 2 * r + 0.77, 0.16, 0.67);
        }
      }
      part(ends, "ceramic", 0xffffff, 0, h + 2.965, 0, r + 1.55, 1.82, r + 1.55);
      part(roof, "tile", 0x384956, 0, h + 2.965, 0, r + 1.55, 1.82, r + 1.55);
      part(box, "wood", 0x954827, 0, h + 3.03, 0, 2 * r + 2.88, 0.19, 2 * r + 2.88);
      if (j === levels - 1) {
        if (levels === 5) {
          part(round, "plain", 0xb69043, 0, h + 5.68, 0, 0.12, 3.36, 0.12);
          for (let k = 0; k < 6; k++)
            part(
              round,
              "plain",
              0xd69232,
              0,
              h + 5 + k * 0.29,
              0,
              0.48 - k * 0.054,
              0.12,
              0.48 - k * 0.054,
            );
        } else part(box, "plain", 0x403944, 0, h + 4.9, 0, 4, 0.24, 0.42);
      }
    }
  }
  // Gate to the river walk. Twin lintels, finials and stone footings.
  for (const x of [-35, -61]) {
    for (const s of [-1, 1]) {
      register(x, s * 2.12, 0.6);
      put(round, "plain", 0xae3117, x, -10.24, s * 2.12, 0.213, 5.4, 0.213);
      put(round, "stone", 0x454146, x, -12.31, s * 2.12, 0.27, 1.34, 0.27);
      put(box, "wood", 0x552818, x, -7.63, s * 2.12, 0.62, 0.24, 0.66);
    }
    for (const [y, w, c] of [
      [-8.53, 5.87, 0x992c17],
      [-7.36, 6.48, 0xcc391b],
      [-7.12, 6.86, 0x312629],
    ])
      put(box, "plain", c, x, y, 0, 0.47, 0.24, w);
    put(box, "plain", 0x312629, x, -7.94, 0, 0.33, 1.26, 0.66);
  }
  for (let i = 0; i < 530; i++) {
    const z = rand() * 184 - 92,
      x = river(z) + (i % 2 ? 1 : -1) * (7.65 + rand() * 0.86);
    if (abs(z) < 1.8) continue;
    const r = rand() * 0.63 + 0.28;
    register(x, z, r + 0.22);
    put(stone, "stone", 0x958979, x, height(x, z) - 0.07, z, r, r * 0.66, r * 0.74, z);
    put(blade, "grass", 0x8b953e, x, height(x, z), z, 0.56, 0.67, 0.56, i);
  }
  await yieldUI();
  festivalIsland(scene, time, put, box, round, soft);
  await autumn(scene, time, put, box, round, stone, height, rock, soft, yieldUI);
  buildTowns(put, box, round, height, scene, register);
  bankGarden(put, stone, height);
  await yieldUI();
  cascades(scene, time, put, spires, field);
  for (const { g, m, items } of batches.values()) {
    if (m === "lantern")
      scene.userData.lanterns = {
        body: materials.lantern,
        passes: lanternLight(scene, items, height),
      };
    const mesh = new T.InstancedMesh(g, materials[m], items.length);
    items.forEach(([mat, col], i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, col);
    });
    if (g.userData.range) mesh.userData = { ...g.userData, reflect: false };
    if (m === "screen") mesh.userData = { range: 272, reflect: false };
    if (m === "grass") mesh.userData = { range: 62, reflect: false };
    if (g === stone)
      mesh.userData = {
        detail: 22,
        range: 105,
        proxy: new T.IcosahedronGeometry(1, 1),
        reflect: false,
      };
    if (
      scene.userData.structures &&
      ["tile", "wood", "plain", "stone", "timber", "screen"].includes(m)
    ) {
      for (const [matrix] of items) {
        const e = matrix.elements;
        if (
          m === "tile" ||
          (Math.hypot(e[0], e[2]) > 2.6 &&
            Math.hypot(e[4], e[5]) > 1.1 &&
            Math.hypot(e[8], e[10]) > 0.025)
        )
          scene.userData.structures.add(g, matrix);
      }
    }
    mesh.receiveShadow = true;
    mesh.castShadow = m !== "grass" && m !== "glow";
    scene.add(mesh);
  }
}
export function landing(x, z) {
  const crossing = bridge(x, z) || (abs(z) < 1.38 && abs(x + 48) < 13);
  return !solid(x, z) && !(abs(x) < 5.6 && abs(z) < 4.2) && (height(x, z) > -14.5 || crossing);
}
// Smooth approaches to the roofline prevent abrupt vertical camera jumps.
export function clearance(x, z) {
  const h = Math.max(-14.1, floor(x, z) + 0.48);
  let result = h;
  function obstacle(d, top, ramp) {
    if (d < ramp) result = Math.max(result, T.MathUtils.lerp(top, h, smooth(d, 0, ramp)));
  }
  if (hypot(x - shrine[0], z - shrine[1]) < 32)
    for (const p of outcrops) obstacle(hypot(x - p.x, z - p.z) - p.width * 1.22, p.top + 1.5, 8);
  obstacle(Math.max(abs(x) - 5.8, abs(z) - 4.4), 6.32, 5);
  for (const [u, v] of places) {
    const d = Math.max(abs(x - u), abs(z - v)) - 5.4;
    if (d < 5) obstacle(d, height(u, v) + 9.3, 5);
  }
  for (const [u, v] of towers) {
    const d = Math.max(abs(x - u), abs(z - v)) - 6.9;
    if (d < 10) obstacle(d, height(u, v) + 26, 10);
  }
  for (const [u, v, a, type] of ward) {
    const dx = x - u,
      dz = z - v;
    if (abs(dx) > 21 || abs(dz) > 21) continue;
    const d = Math.max(
      abs(dx * cos(a) - dz * sin(a)) - (type === 5 ? 12 : 6),
      abs(dx * sin(a) + dz * cos(a)) - (type === 5 ? 9 : 5.5),
    );
    if (d < 6) obstacle(d, height(u, v) + [7, 11, 8, 12, 27, 22][type], 6);
  }
  if (z < -170) for (const [a, b, y, r] of spires) obstacle(hypot(x - a, z - b) - r, y + 2, 10);
  if (abs(x + 50) < 21 && z < -167 && z > -281) {
    const d = abs(x + 50) - 15;
    obstacle(d, T.MathUtils.lerp(h, 41, smooth(-z, 171, 189)), 6);
    obstacle(d, T.MathUtils.lerp(h, 79, smooth(-z, 203, 216)), 6);
  }
  return result;
}
// Two instanced passes for lamp halos and spill. No per-lantern shadow lights.
function lanternLight(scene, items, height) {
  const passes = [];
  for (const ground of [false, true]) {
    const m = new T.ShaderMaterial({
      uniforms: { daylight: scene.userData.daylight },
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p;varying float opacity;uniform float daylight;
  void main(){
   p=uv-.5;
   vec4 mv=modelViewMatrix*instanceMatrix[3];
   opacity=(1.-smoothstep(.15,.68,daylight))*(1.-smoothstep(22., 70.,-mv.z));
   ${ground ? "mv+=modelViewMatrix*vec4(position.x*7.,0.,-position.y*7.,0.);" : "mv.xy+=position.xy*2.96; mv.z+=.46;"}
   gl_Position=projectionMatrix*mv;
  }`,
      fragmentShader: `varying vec2 p;varying float opacity;
  void main(){
   float d=length(p)*2.;
   float intensity=opacity*pow(max(0.,1.-d*d),3.)*${ground ? ".25" : ".175/(1.+16.*d*d)"};
   gl_FragColor=vec4(1.,.51,.18,intensity);
  }`,
    });
    const geo = new T.PlaneGeometry(1, 1);
    geo.computeBoundingSphere();
    geo.boundingSphere.radius = ground ? 5 : 2;
    const mesh = new T.InstancedMesh(geo, m, items.length);
    const pos = new T.Vector3(),
      mat = new T.Matrix4();
    mesh.count = 0;
    for (const [matrix] of items) {
      pos.setFromMatrixPosition(matrix);
      if (ground) {
        if (Math.abs(matrix.elements[5] - 0.46) > 0.001) continue;
        pos.y = height(pos.x, pos.z) + 0.073;
      }
      mesh.setMatrixAt(mesh.count++, mat.makeTranslation(pos.x, pos.y, pos.z));
    }
    mesh.userData = { range: 70, reflect: false };
    scene.add(mesh);
    passes.push(m);
  }
  return passes;
}
