import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Unit-wide pierced panels. Use a shared indexed mesh for posts, rails,
// fretwork and the turned centre flower. Gaps are open through both faces.
export function lattice(type) {
  const items = [];
  function add(g, c, x = 0, y = 0, z = 0) {
    g.translate(x, y, z);
    const colors = [],
      tone = new T.Color(c);
    for (let k = 0; k < g.attributes.position.count; k++) colors.push(tone.r, tone.g, tone.b);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    items.push(g);
  }
  const red = type === 0 ? 0x8b3021 : 0x58291c,
    gilt = 0xe3ac56;
  function rail(x1, y1, x2, y2, w, d, depth = 0, c = red) {
    add(
      new T.BoxGeometry(Math.hypot(x2 - x1, y2 - y1) + 0.009, w, d).rotateZ(
        Math.atan2(y2 - y1, x2 - x1),
      ),
      c,
      (x1 + x2) / 2,
      (y1 + y2) / 2,
      depth,
    );
  }
  for (const sign of [-1, 1]) {
    rail(-0.497, sign * 0.155, 0.497, sign * 0.155, 0.028, 0.074);
    rail(-0.493, sign * 0.131, 0.493, sign * 0.131, 0.009, 0.085, 0, gilt);
    for (const j of [-1, 1]) {
      rail(0.478 * sign, 0, 0.478 * sign, 0.148 * j, 0.027, 0.064);
      rail(0.091 * sign, 0, 0.208 * sign, 0.117 * j, 0.021, 0.046);
      rail(0.208 * sign, 0.117 * j, 0.325 * sign, 0, 0.021, 0.046);
      rail(0.295 * sign, 0, 0.416 * sign, 0.12 * j, 0.021, 0.046);
      rail(0.412 * sign, 0.112 * j, 0.467 * sign, 0.057 * j, 0.021, 0.046);
      rail(0.16 * sign, 0.048 * j, 0.252 * sign, 0.048 * j, 0.014, 0.061, 0, gilt);
      rail(0.209 * sign, 0.047 * j, 0.209 * sign, 0, 0.014, 0.061, 0, gilt);
    }
    add(new T.TorusGeometry(0.109, 0.009, 6, 32), gilt, 0, 0, 0.023 * sign);
    add(new T.TorusGeometry(0.086, 0.006, 6, 24), gilt, 0, 0, 0.026 * sign);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const petal = new T.SphereGeometry(1, 8, 6).scale(0.038, 0.013, 0.009).rotateZ(a);
      add(petal, gilt, 0.052 * Math.cos(a), 0.052 * Math.sin(a), 0.035 * sign);
    }
    add(new T.SphereGeometry(0.027, 12, 8), 0x61a49b, 0, 0, sign * 0.042);
  }
  add(new T.CylinderGeometry(0.109, 0.109, 0.047, 24).rotateX(Math.PI / 2), 0x213f42);
  const g = mergeGeometries(items);
  for (const item of items) item.dispose();
  g.userData = { range: type === 0 ? 55 : 34 };
  return g;
}

export function bridgeLantern(put, round, box) {
  const base = new T.LatheGeometry(
    [
      [0.102, 0],
      [0.134, 0.021],
      [0.134, 0.059],
      [0.083, 0.094],
      [0.071, 0.286],
      [0.136, 0.317],
      [0.152, 0.348],
      [0.09, 0.37],
    ].map((a) => new T.Vector2(...a)),
    16,
  );
  const roof = new T.LatheGeometry(
    [
      [0, 0],
      [0.282, 0.011],
      [0.322, 0.038],
      [0.235, 0.079],
      [0.108, 0.154],
      [0.058, 0.182],
      [0.076, 0.228],
      [0.006, 0.312],
    ].map((a) => new T.Vector2(...a)),
    6,
  );
  const pane = new T.CylinderGeometry(0.166, 0.15, 0.391, 6);
  for (const g of [base, roof, pane]) g.userData = { range: 112 };
  return (x, y, z) => {
    put(base, "metal", 0xce9141, x, y, z, 1, 1, 1);
    put(pane, "screen", 0xffce72, x, y + 0.54, z, 1, 1, 1);
    put(roof, "metal", 0x38615f, x, y + 0.726, z, 1, 1, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      put(
        box,
        "wood",
        0x4f2015,
        x + 0.163 * Math.sin(a),
        y + 0.536,
        z + 0.163 * Math.cos(a),
        0.022,
        0.406,
        0.023,
        a,
      );
    }
    for (const dy of [0.369, 0.439, 0.673, 0.726])
      put(round, "metal", 0xc68d46, x, y + dy, z, 0.163, 0.022, 0.163);
  };
}
