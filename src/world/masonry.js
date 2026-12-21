import * as T from "three";
import { random } from "./grove.js";

// One 1.6 m road bay in instance coordinates. The profiles share their top
// height with the walkable surface, including ramps and the low-detail mesh.
export function flagstones(close = true) {
  const seed = random(1318);
  const pos = [],
    uv = [],
    idx = [];
  function block(x, z, w, d, kind) {
    const k = pos.length / 3;
    const value = seed();
    const c = kind < 0 ? 0 : 0.014 + 0.029 * seed();
    const outline = [
      [-1, -1, c, 0],
      [-1, -1, 0, c],
      [-1, 1, 0, c],
      [-1, 1, c, 0],
      [1, 1, c, 0],
      [1, 1, 0, c],
      [1, -1, 0, c],
      [1, -1, c, 0],
    ];
    const lip = kind < 0 ? 0 : 0.004;
    const height = kind < 0 ? 0.4 : 0.5 + value * 0.006;
    const rings =
      kind < 0
        ? [
            [0, -0.5],
            [0, height],
          ]
        : close
          ? [
              [lip, 0.394],
              [lip, height - 0.034],
              [lip + 0.003, height - 0.011],
              [lip + 0.011, height],
            ]
          : [
              [lip + 0.003, 0.401],
              [lip + 0.005, height],
            ];
    for (const [layer, [offset, y]] of rings.entries()) {
      for (const [i, [a, b, u, v]] of outline.entries()) {
        const px = x + a * (w * 0.5 - u - offset),
          pz = z + b * (d * 0.5 - v - offset);
        pos.push(px / 1.6, y, pz / 4.59);
        uv.push(value, kind);
        if (layer) {
          const j = k + layer * 8 + i,
            l = k + layer * 8 + ((i + 1) % 8);
          idx.push(j - 8, l - 8, j, l - 8, l, j);
        }
      }
    }
    const top = k + 8 * (rings.length - 1);
    for (let i = 1; i < 7; i++) idx.push(top, top + i, top + i + 1);
  }
  block(0, 0, 1.6, 4.59, -1);
  for (let i = 0; i < 12; i++) {
    const z = (i - 5.5) * 0.294;
    const ratio = 0.14 + 0.18 * seed();
    const spans = i % 2 ? [ratio, 0.49, 0.51 - ratio] : [0.49 + 0.17 * (seed() - 0.5), 0, 0];
    if (!spans[1]) spans.splice(1, 2, 1 - spans[0]);
    let a = -0.8;
    for (const portion of spans) {
      block(a + portion * 0.8, z, portion * 1.6, 0.294, 0);
      a += portion * 1.6;
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) block((i - 1.5) * 0.4, side * 1.866, 0.4, 0.204, 1);
    for (let i = 0; i < 9; i++) block(((i - 4) * 1.6) / 9, side * 2.059, 1.6 / 9, 0.182, 2);
    block(0, side * 2.222, 1.6, 0.144, 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (close) g.userData = { range: 190, detail: 30, proxy: flagstones(false) };
  return g;
}

// Quarter-round board edges and a recessed underside. Unlike a single slab,
// each board casts its own edge shadow and accepts light at a grazing angle.
export function planks() {
  const p = [],
    uv = [],
    indices = [];
  for (let plank = 0; plank < 2; plank++) {
    const k = p.length / 3;
    const profile = [];
    for (let corner = 0; corner < 4; corner++) {
      const a = (corner * 3.14159265) / 2;
      for (let step = 0; step <= 5; step++) {
        const t = a + (step * Math.PI) / 10;
        profile.push([
          (corner === 0 || corner === 3 ? 0.221 : -0.221) + 0.021 * Math.cos(t),
          (corner < 2 ? 0.469 : -0.469) + 0.031 * Math.sin(t),
        ]);
      }
    }
    for (const [row, [z, r]] of [
      [-0.5, 0.938],
      [-0.498, 1],
      [0.498, 1],
      [0.5, 0.938],
    ].entries()) {
      for (const [i, [x, y]] of profile.entries()) {
        p.push(plank * 0.5 - 0.25 + x * r, y * r, z);
        uv.push(plank, z);
        const a = k + row * 24 + i,
          b = k + row * 24 + ((i + 1) % 24);
        if (row) indices.push(a - 24, b - 24, a, a, b - 24, b);
      }
    }
    for (let j = 1; j < 23; j++)
      indices.push(k, k + j + 1, k + j, k + 72, k + 72 + j, k + 72 + j + 1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.userData = { range: 265, detail: 52, proxy: new T.BoxGeometry() };
  return g;
}
