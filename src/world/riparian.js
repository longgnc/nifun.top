import * as T from "three";
import { random } from "./grove.js";
import { districts, road, breadth, river, footprint } from "./atlas.js";
const { sin, cos, PI } = Math;

// Small woody azaleas. Carry both the clumps of leaves and the open flowers
// in one vertex-coloured mesh. Each bloom is a whorl of five cup-shaped petals.
export function azalea(far = false) {
  const next = random(101);
  const p = [],
    c = [],
    indices = [];
  function leaf(x, y, z, a, r, w, lift, hue) {
    const k = p.length / 3;
    for (const [u, v, h] of [
      [0, 0, 0],
      [0.49, -1, 0.04],
      [0.48, 0, 0.27],
      [0.49, 1, 0.05],
      [1, 0, 0],
    ]) {
      p.push(
        x + cos(a) * r * u - sin(a) * v * w,
        y + lift * u + h * w,
        z + sin(a) * r * u + cos(a) * w * v,
      );
      c.push(
        ...hue
          .clone()
          .multiplyScalar(0.57 + 0.56 * u + 0.24 * h)
          .toArray(),
      );
    }
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 4, k + 2, k + 4, k + 3, k, k + 2, k + 3);
  }
  for (let i = 0; i < (far ? 42 : 115); i++) {
    const u = i / (far ? 42 : 115),
      a = i * 2.39996;
    const r = Math.sqrt(1 - u * u) * (0.34 + next() * 0.27);
    const x = r * cos(a),
      z = r * sin(a),
      y = 0.08 + 0.63 * u + 0.15 * (next() - 0.5);
    const base = new T.Color().setHSL(
      0.26 + 0.084 * next(),
      0.47,
      0.091 + 0.21 * u + 0.058 * next(),
    );
    for (let t = 0; t < (far ? 4 : 6); t++)
      leaf(
        x,
        y,
        z,
        t * 2.4 + a,
        (far ? 0.31 : 0.213) * (0.48 + next()),
        far ? 0.107 : 0.055,
        0.21 * next() - 0.046,
        base,
      );
    if (next() > 0.39 || u < 0.32) continue;
    const color = new T.Color([0xfff2de, 0xffadbb, 0xf38091][i % 3]);
    for (let t = 0; t < 5; t++)
      leaf(
        x,
        y + 0.123,
        z,
        t * 1.256 + a,
        far ? 0.098 : 0.082,
        0.041,
        0.032 + 0.036 * next(),
        color,
      );
    if (!far)
      for (let t = 0; t < 5; t++)
        leaf(x, y + 0.135, z, t * 1.256 + a, 0.019, 0.006, 0.056, new T.Color(0xffca54));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  if (!far) g.userData = { range: 92, detail: 18, proxy: azalea(true) };
  return g;
}

export function bankGarden(put, stone, height) {
  const rand = random(617);
  const shrub = azalea();
  function bush(x, z, r, shade) {
    put(
      shrub,
      "petals",
      shade,
      x,
      height(x, z) - 0.071,
      z,
      r,
      r * (0.77 + rand() * 0.41),
      r,
      rand() * PI * 2,
    );
  }
  for (const [i, [cx, cz, , w]] of districts.entries()) {
    for (let j = 0; j < 68; j++) {
      const u = (rand() - 0.5) * (i < 4 ? w * 1.85 : 62);
      const d = (j % 2 ? 1 : -1) * (3.76 + rand() * (i < 4 ? 1.93 : 5.4));
      const x = cx + (i < 4 ? u : d),
        z = cz + (i < 4 ? d : u);
      if (road(x, z) < 3.58 || height(x, z) < -14 || footprint(x, z, 0.78)) continue;
      if (i >= 5 && u < 0) continue;
      if (i < 4 && Math.abs(d) < 4.84 && Math.abs(u) < 48) continue;
      bush(x, z, 0.49 + rand() * 0.74, i % 2 ? 0xffc8aa : 0xfff9ee);
    }
  }
  // Follow the actual intersection of river and terrain, including the delta.
  // Only a fraction of the bank gets boulders, with gaps for fishing boats.
  for (const side of [-1, 1])
    for (let i = 0; i < 345; i++) {
      const z = i * 1.354 - 181;
      if (Math.abs(z) < 3 || Math.abs(z + 134) < 4.1 || Math.abs(z - 148) < 4.1) continue;
      if (sin(z * 0.25 + side) + 0.52 * cos(0.73 * z) < -0.37) continue;
      const center = river(z),
        width = breadth(z);
      let lo = width,
        hi = width + 9;
      if (height(center + side * lo, z) > -14.52 || height(center + side * hi, z) < -14.52)
        continue;
      for (let k = 0; k < 7; k++) {
        const mid = 0.5 * (lo + hi);
        if (height(center + side * mid, z) > -14.52) hi = mid;
        else lo = mid;
      }
      const x = center + side * hi;
      const r = 0.45 + 1.28 * rand();
      for (let j = 0; j < 4; j++) {
        const s = j === 0 ? r : r * 0.58 * rand() + 0.058;
        const a = x - side * rand() * 1.4,
          b = z + rand() * 1.5;
        put(
          stone,
          "stone",
          j === 0 ? 0x58615b : 0x887b67,
          a,
          -14.71,
          b,
          s,
          s * (0.45 + rand() * 0.44),
          s * 1.31,
          b,
        );
        if (!j)
          put(stone, "stone", 0x758835, a, -14.69 + s * 0.427, b, s * 0.78, s * 0.244, s * 1.22, b);
      }
      if (rand() > 0.42 && road(x, z) > 3.1)
        bush(x + side * 0.63, z, 0.55 + 0.71 * rand(), 0xffe9b4);
    }
  for (let i = 0; i < 237; i++) {
    const a = rand() * PI * 2,
      r = 38 + 264 * rand();
    const x = r * cos(a),
      z = r * sin(a);
    if (
      road(x, z) < 5 ||
      height(x, z) < -13.8 ||
      footprint(x, z, 3) ||
      Math.abs(height(x + 1, z) - height(x - 1, z)) > 1.21
    )
      continue;
    for (let n = 0; n < 4; n++)
      bush(x + rand() * 3, z + rand() * 3, 0.86 + 1.47 * rand(), 0xffedbb);
  }
}
