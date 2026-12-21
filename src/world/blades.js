import { burnish, inlay } from "./goldsmith.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export function mount(id) {
  const thunder = id === "keqing";
  const root = new T.Group(),
    parts = new Map();
  root.name = thunder ? "霆霓" : "铃月";
  const lacquer = new T.MeshStandardMaterial({
    color: thunder ? 0x312059 : 0x733543,
    metalness: 0.3,
    roughness: 0.32,
  });
  const enamel = new T.MeshStandardMaterial({
    color: thunder ? 0x8663db : 0xf7dec5,
    roughness: 0.31,
  });
  const rim = new T.MeshStandardMaterial({
    color: thunder ? 0xe6e3ff : 0xffb066,
    roughness: 0.23,
    metalness: 0.42,
    emissive: thunder ? 0x393653 : 0x542711,
  });
  const core = new T.MeshBasicMaterial({ color: thunder ? 0xe7bfff : 0xfff5c5 });
  const accent = new T.MeshBasicMaterial({ color: thunder ? 0xbc76ff : 0xff806e });
  function put(g, m, x = 0, y = 0, z = 0) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    if (!parts.has(m)) parts.set(m, []);
    parts.get(m).push(g);
  }
  function silhouette(points, h, y, m, bevel = 0.007) {
    const path = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
    path.closePath();
    put(
      new T.ExtrudeGeometry(path, {
        depth: h,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
      }).rotateX(-Math.PI / 2),
      m,
      0,
      y,
      0,
    );
  }
  function pin(x, z, r, y, m) {
    put(new T.SphereGeometry(r, 16, 10).scale(1, 0.57, 1), m, x, y, z);
  }
  function handle(z, r, len, m) {
    put(new T.CylinderGeometry(r, r, len, 20).rotateX(Math.PI / 2), m, 0, 0, z);
  }
  if (thunder) {
    // Three stepped facets, with separated lightning fins.
    silhouette(
      [
        [-0.172, -0.69],
        [-0.207, 0.38],
        [-0.145, 1.16],
        [0, 1.93],
        [0.145, 1.16],
        [0.207, 0.38],
        [0.172, -0.69],
      ],
      0.036,
      -0.025,
      rim,
    );
    silhouette(
      [
        [-0.147, -0.71],
        [-0.155, 0.4],
        [0, 1.6],
        [0.155, 0.4],
        [0.147, -0.71],
      ],
      0.018,
      0.012,
      lacquer,
    );
    for (const side of [-1, 1]) {
      const flip = (pts) => pts.map(([x, z]) => [side * x, z]);
      silhouette(
        flip([
          [0.16, -0.49],
          [0.49, -0.29],
          [0.28, -0.62],
          [0.56, -0.57],
          [0.22, -0.92],
          [0.08, -0.79],
        ]),
        0.044,
        -0.012,
        rim,
      );
      silhouette(
        flip([
          [0.14, -0.56],
          [0.4, -0.39],
          [0.21, -0.67],
          [0.44, -0.64],
          [0.22, -0.84],
          [0.11, -0.75],
        ]),
        0.025,
        0.04,
        enamel,
      );
      silhouette(
        flip([
          [0.24, -0.77],
          [0.43, -1.09],
          [0.14, -0.9],
          [0.1, -0.77],
        ]),
        0.016,
        0.01,
        accent,
      );
      silhouette(
        flip([
          [0.2, 0.28],
          [0.29, 0.09],
          [0.18, 1.02],
        ]),
        0.02,
        0,
        enamel,
      );
    }
    silhouette(
      [
        [0, -0.73],
        [-0.08, -0.21],
        [0.006, -0.26],
        [-0.05, 0.62],
        [0.045, 0.49],
        [0, 1.35],
        [0.104, 0.32],
        [0.023, 0.42],
        [0.09, -0.42],
        [0.006, -0.33],
      ],
      0.01,
      0.035,
      core,
    );
    silhouette(
      [
        [0, -1.05],
        [0.2, -0.72],
        [0, -0.42],
        [-0.2, -0.72],
      ],
      0.05,
      0.017,
      lacquer,
    );
    silhouette(
      [
        [0, -0.94],
        [0.124, -0.72],
        [0, -0.51],
        [-0.124, -0.72],
      ],
      0.02,
      0.075,
      rim,
    );
    put(new T.OctahedronGeometry(0.107).scale(0.83, 0.72, 1.32), accent, 0, 0.105, -0.72);
    handle(-1.115, 0.045, 0.68, lacquer);
    for (let j = 0; j < 8; j++) handle(-0.98 - j * 0.057, 0.05, 0.012, j % 2 ? enamel : rim);
    put(new T.OctahedronGeometry(0.105).scale(1, 0.76, 1.52), rim, 0, 0, -1.52);
    pin(0, -1.52, 0.061, 0.064, accent);
  } else {
    // Leaf-shaped ivory blade, crescent guard and two cat ear inlays.
    const curve = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      curve.push([
        0.222 * Math.sqrt(1 - t * t) * (0.78 + 0.23 * Math.sin(t * Math.PI)),
        2.37 * t - 0.65,
      ]);
    }
    const leaf = [
      ...curve,
      ...curve
        .slice(0, -1)
        .reverse()
        .map(([x, z]) => [-x, z]),
    ];
    silhouette(leaf, 0.042, -0.024, rim);
    silhouette(
      leaf.map(([x, z]) => [x * 0.81, z * 0.96]),
      0.019,
      0.02,
      enamel,
    );
    silhouette(
      [
        [0, -0.53],
        [-0.044, 0.15],
        [0, 1.57],
        [0.044, 0.15],
      ],
      0.006,
      0.047,
      accent,
    );
    for (const s of [-1, 1]) {
      const flip = (pts) => pts.map(([x, z]) => [s * x, z]);
      silhouette(
        flip([
          [0, -0.84],
          [0.19, -0.81],
          [0.36, -0.71],
          [0.44, -0.53],
          [0.43, -0.33],
          [0.36, -0.5],
          [0.26, -0.56],
          [0, -0.59],
        ]),
        0.051,
        -0.018,
        rim,
      );
      silhouette(
        flip([
          [0.15, -0.76],
          [0.32, -0.69],
          [0.39, -0.53],
          [0.27, -0.61],
          [0.1, -0.62],
        ]),
        0.012,
        0.042,
        lacquer,
      );
      silhouette(
        flip([
          [0.025, -0.68],
          [0.17, -0.46],
          [0.147, -0.76],
        ]),
        0.035,
        0.039,
        rim,
      );
      silhouette(
        flip([
          [0.064, -0.649],
          [0.148, -0.53],
          [0.126, -0.68],
        ]),
        0.012,
        0.083,
        accent,
      );
      pin(0.35 * s, -0.671, 0.036, 0.047, core);
      for (let j = 0; j < 3; j++)
        pin(s * (0.115 - j * 0.017), 0.72 + j * 0.135, 0.022 - j * 0.004, 0.044, rim);
    }
    pin(0, -0.72, 0.157, 0.05, rim);
    pin(0, -0.72, 0.131, 0.083, lacquer);
    pin(0, -0.745, 0.053, 0.157, accent);
    for (const x of [-1, 0, 1]) pin(x * 0.058, -0.674 - 0.018 * x * x, 0.022, 0.151, core);
    handle(-1.053, 0.053, 0.6, lacquer);
    for (let i = 0; i < 8; i++) handle(-0.87 - i * 0.059, 0.057, 0.021, i % 2 ? rim : enamel);
    pin(0, -1.396, 0.109, 0, rim);
    pin(0, -1.396, 0.071, 0.047, accent);
    put(new T.TorusGeometry(0.083, 0.012, 8, 28).rotateX(Math.PI / 2), rim, 0, 0, -1.53);
  }
  lacquer.side = enamel.side = T.DoubleSide;
  burnish(rim, 0.96);
  burnish(enamel, 0.44);
  burnish(lacquer, 0.245);
  inlay({ put, pin, thunder, rim, core, enamel, lacquer, accent });
  for (const [material, geos] of parts) {
    const mesh = new T.Mesh(mergeGeometries(geos), material);
    root.add(mesh);
    for (const g of geos) g.dispose();
  }
  const trails = [];
  for (let j = 0; j < 4; j++) {
    const geo = new T.PlaneGeometry(1, 1, 1, 26);
    const mat = new T.MeshBasicMaterial({
      color: j % 2 ? accent.color : core.color,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: j === 0 ? T.NormalBlending : T.AdditiveBlending,
    });
    const ribbon = new T.Mesh(geo, mat);
    ribbon.frustumCulled = false;
    root.add(ribbon);
    trails.push(ribbon);
  }
  function flow(t, speed, turn) {
    core.color
      .setHex(thunder ? 0xf5deff : 0xfff6dd)
      .multiplyScalar(1.42 + 0.29 * Math.sin(3.8 * t) + 0.41 * speed);
    accent.color
      .setHex(thunder ? 0xb77aff : 0xff816b)
      .multiplyScalar(1.21 + 0.25 * Math.sin(5 * t));
    trails.forEach(({ geometry, material }, j) => {
      const attr = geometry.attributes.position;
      material.opacity = j === 0 ? 0.84 : 0.27 + speed * 0.43;
      for (let i = 0; i <= 26; i++) {
        const f = i / 26;
        const swing = t * 5 - f * 6.6 + j * 0.83,
          r = (1 - f) * (0.015 + j * 0.006);
        const x =
          (j < 2 ? 0 : (j === 2 ? -1 : 1) * 0.34) + f * (Math.sin(swing) * 0.122 - turn * f * 1.2);
        const y = -0.035 + f * (Math.cos(swing) * 0.069 - 0.31 * (1 - speed));
        const z = (j < 2 ? -1.52 : -0.67) - f * (0.5 + speed * (1.9 + j * 0.2));
        for (let s = 0; s < 2; s++) attr.setXYZ(i * 2 + s, x + (s ? 1 : -1) * r, y, z);
      }
      attr.needsUpdate = true;
    });
  }
  return { root, flow };
}
