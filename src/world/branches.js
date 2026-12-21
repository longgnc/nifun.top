import * as T from "three";
const { sin, cos, PI } = Math;
// Build a single indexed tree per species. Each successive ring transports the
// last tangent frame, avoiding the twists and visible gaps of stacked cones.
export function orchardTree(pine, coarse = false) {
  const positions = [],
    indices = [],
    uv = [];
  const v = (...args) => new T.Vector3(...args);
  const radial = (a, d, y) => v(cos(a) * d, y, sin(a) * d);
  const spine = (t) =>
    v(0.16 * sin(5 * t) + 0.067 * sin(14 * t), t * 7.43, 0.138 * sin(8 * t) - 0.037 * sin(22 * t));
  function limb(curve, radius, rows, sides, flute = 0.09) {
    let left = v(1, 0, 0),
      prev = curve(0),
      length = 0;
    const base = positions.length / 3;
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        c = curve(t);
      length += prev.distanceTo(c);
      prev = c;
      const axis = curve(t + 0.002)
        .sub(curve(t - 0.002))
        .normalize();
      const up = axis.clone().cross(left).normalize();
      left = up.clone().cross(axis).normalize();
      const r = radius(t);
      for (let j = 0; j <= sides; j++) {
        const a = (j * 2 * PI) / sides;
        const d = r * (1 + flute * (0.69 * cos(a * 5 - 0.7 * t) + 0.31 * cos(a * 9 + t * 4)));
        const p = c
          .clone()
          .addScaledVector(left, d * cos(a))
          .addScaledVector(up, d * sin(a));
        positions.push(p.x, p.y, p.z);
        uv.push(j / sides, length * 0.55);
        const k = base + i * (sides + 1) + j;
        if (i && j) indices.push(k - sides - 2, k - sides - 1, k, k - sides - 2, k, k - 1);
      }
    }
  }
  limb(
    (t) => spine(t * 1.11 - 0.135),
    (t) =>
      0.017 +
      (pine ? 0.221 : 0.251) * (1 - t) ** 0.77 +
      0.148 * Math.exp(-((t - 0.102) ** 2) * 200),
    coarse ? 9 : 32,
    coarse ? 7 : 17,
    0.17,
  );
  for (let i = 0; i < (coarse ? 4 : 9); i++) {
    const a = i * 2.4,
      reach = 0.74 + 0.24 * cos(a * 7);
    limb(
      (t) =>
        radial(a + t * 0.31, 0.13 + reach * t, 0.51 * (1 - t) ** 3 - 0.32 * t + 0.036 * sin(7 * t)),
      (t) => 0.177 * (1 - t) + 0.022,
      coarse ? 2 : 7,
      coarse ? 4 : 8,
      0.18,
    );
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      h = i / 18,
      start = spine(0.184 + h * 0.676);
    const reach = (pine ? 1.95 : 2.1) * (1 - h * (pine ? 0.78 : 0.53)) * (1 + 0.15 * cos(i * 3));
    const rise = (pine ? 1.56 : 1.38) * (1 - 0.45 * h);
    const branch = (t) =>
      start
        .clone()
        .add(
          radial(
            a + 0.161 * sin(t * 5 + i),
            reach * t,
            rise * (0.92 * t + 0.16 * sin(t * 5.9)) + 0.093 * t * sin(i + t * 8),
          ),
        );
    limb(
      branch,
      (t) => (0.115 - h * 0.061) * (1 - t) ** 1.15 + 0.008,
      coarse ? 2 : 8,
      coarse ? 4 : 7,
    );
    if (!coarse)
      for (let j = 0; j < 4; j++) {
        const k = 0.24 + j * 0.18,
          q = branch(k),
          angle = a + (j % 2 ? 1 : -1) * (0.66 + 0.18 * j);
        limb(
          (t) =>
            q
              .clone()
              .add(
                radial(
                  angle + 0.19 * t,
                  t * reach * 0.39,
                  t * (0.22 + 0.23 * cos(a + j)) + 0.18 * t * t,
                ),
              ),
          (t) => 0.037 * (1 - t) + 0.004,
          4,
          4,
        );
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
