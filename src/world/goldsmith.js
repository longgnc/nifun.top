import * as T from "three";
const { sin, cos, PI } = Math;

// Reflect broad bands of warm sky and cool ground in tiny bevels. A local
// probe is impractical on fast moving swords, so use an analytic sky.
export function burnish(material, strength) {
  material.customProgramCacheKey = () => "burnished-" + strength;
  material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 ray=reflect(-normalize(vViewPosition),normal);
      float grazing=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      float strip=pow(max(0.,1.-abs(ray.x+.51*ray.y-.24)),14.);
      float shine=pow(max(0.,1.-abs(ray.y-.47)),7.);
      float band=pow(max(0.,1.-abs(ray.x+.49)),16.);
      vec3 light=mix(vec3(.091,.062,.065),vec3(.52,.82,1.09),smoothstep(-.11,.66,ray.y));
      outgoingLight+=${strength}*(diffuseColor.rgb*(light*.24+strip*.94+shine*.46)+vec3(.89,.95,1.)*(.39*grazing+band*.54));
      #include <opaque_fragment>`,
    );
  };
  return material;
}

export function inlay({ put, pin, thunder, rim, core, enamel, lacquer, accent }) {
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const gem = burnish(
    new T.MeshStandardMaterial({
      color: thunder ? 0x6830d9 : 0xff4e51,
      roughness: 0.12,
      metalness: 0.17,
      emissive: thunder ? 0x2a0371 : 0x640916,
      flatShading: true,
    }),
    0.93,
  );
  function wire(points, width, m, steps = 22, sides = 6) {
    const path = new T.CatmullRomCurve3(points);
    put(new T.TubeGeometry(path, steps, width, sides, false), m);
  }
  function bezel(x, y, z, r, mat, stretch = 1) {
    put(new T.TorusGeometry(r, 0.0067, 7, 40).scale(1, stretch, 1).rotateX(PI / 2), mat, x, y, z);
  }
  // Cross-bound hilt. The two braids wind on opposite helices and alternate
  // heights over each crossing.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const pts = [];
      for (let k = 0; k <= 108; k++) {
        const t = k / 108,
          a = sign * 8 * PI * t + i * PI;
        const r = (thunder ? 0.052 : 0.06) + 0.0032 * sign * cos(16 * PI * t);
        pts.push(v(r * cos(a), r * sin(a), (thunder ? -0.954 : -0.858) - t * 0.469));
      }
      wire(pts, 0.0042, i ? rim : accent, 124, 6);
    }
  }
  const end = thunder ? -1.521 : -1.402;
  bezel(0, 0.024, end, 0.115, rim, thunder ? 1.45 : 1);
  bezel(0, 0.035, end, 0.089, enamel, thunder ? 1.43 : 1);
  put(new T.OctahedronGeometry(0.065, 1).scale(0.78, 0.56, 1.18), gem, 0, 0.073, end);
  for (let j = 0; j < 12; j++) {
    const a = (j * PI) / 6;
    pin(
      0.101 * cos(a),
      end + (thunder ? 0.143 : 0.102) * sin(a),
      j % 3 ? 0.007 : 0.012,
      0.036,
      j % 3 ? rim : core,
    );
  }
  // Inlaid paired lines track the change of width along the fuller.
  for (const side of [-1, 1]) {
    const p = (x, y, z) => v(x * side, y, z);
    for (let j = 0; j < 2; j++) {
      const pts = [];
      for (let i = 0; i <= 42; i++) {
        const t = i / 42;
        const span = thunder ? 0.141 * (1 - 0.77 * t * t) : 0.138 * Math.sqrt(1 - t * t);
        pts.push(
          p(
            span * (1 - 0.19 * j) + 0.012 * sin(t * PI * 4) * j,
            thunder ? 0.038 : 0.047,
            -0.514 + t * 2.045,
          ),
        );
      }
      wire(pts, 0.0048, j ? rim : core, 52);
    }
    if (thunder) {
      wire(
        [
          p(0.066, 0.086, -0.788),
          p(0.24, 0.083, -0.76),
          p(0.412, 0.081, -0.647),
          p(0.273, 0.083, -0.616),
          p(0.391, 0.079, -0.414),
        ],
        0.009,
        rim,
      );
      wire(
        [
          p(0.06, 0.051, -0.183),
          p(0.13, 0.051, -0.052),
          p(0.082, 0.051, -0.063),
          p(0.133, 0.051, 0.161),
        ],
        0.008,
        enamel,
      );
    } else {
      wire(
        [
          p(0.106, 0.11, -0.7),
          p(0.24, 0.093, -0.691),
          p(0.35, 0.084, -0.589),
          p(0.38, 0.072, -0.49),
          p(0.34, 0.074, -0.544),
          p(0.309, 0.085, -0.564),
        ],
        0.009,
        rim,
      );
      wire(
        [
          p(0.048, 0.057, 0.028),
          p(0.119, 0.064, 0.2),
          p(0.077, 0.063, 0.35),
          p(0.052, 0.063, 0.216),
          p(0.087, 0.064, 0.202),
        ],
        0.005,
        rim,
      );
    }
    // Curved, overlapping feathers made from a convex sheet with a crest,
    // enamel recess, gold piping and an individually set jewel at the root.
    for (let i = 0; i < 4; i++) {
      const dir = (thunder ? 0.38 : 0.21) + i * (thunder ? 0.312 : 0.379);
      const length = (thunder ? 0.659 : 0.581) - 0.081 * i;
      const origin = p(0.142, 0.056 + i * 0.014, -0.677 - 0.037 * i);
      const point = (t, b) => {
        const width =
          (thunder ? 0.074 : 0.089) *
          Math.pow(Math.max(0, sin(t * PI)), thunder ? 0.83 : 0.54) *
          (1 - 0.083 * i);
        const arch = thunder
          ? -0.157 * (t < 0.62 ? t / 0.62 : (1 - t) / 0.38)
          : 0.119 * sin(PI * t);
        const u = t * length;
        return origin
          .clone()
          .add(
            p(
              u * cos(dir) + sin(dir) * (arch + b * width),
              (0.125 + 0.027 * i) * t + 0.033 * sin(PI * t) * (1 - b * b),
              -u * sin(dir) + cos(dir) * (arch + b * width),
            ),
          );
      };
      const positions = [],
        indices = [];
      for (let j = 0; j <= 26; j++)
        for (let k = 0; k <= 6; k++) {
          const a = positions.length / 3;
          positions.push(...point(0.001 + (0.998 * j) / 26, k / 3 - 1).toArray());
          if (j && k) {
            const f = [a - 8, a - 7, a, a - 8, a, a - 1];
            indices.push(...(side === -1 ? f : f.reverse()));
          }
        }
      const wing = new T.BufferGeometry();
      wing.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      wing.setIndex(indices);
      wing.computeVertexNormals();
      put(wing, i % 2 ? lacquer : enamel);
      for (const edge of [-1, 0, 1]) {
        const points = Array.from({ length: 21 }, (_, k) => point(k / 20, edge));
        wire(points, edge ? 0.0081 : 0.005, edge ? rim : core, 27);
      }
      for (const b of [-1, 1])
        wire(
          [point(0.12, 0), point(0.33, b * 0.57), point(0.63, b * 0.54), point(0.92, 0)],
          0.004,
          accent,
          17,
        );
      const socket = point(0.386, 0);
      bezel(socket.x, socket.y + 0.004, socket.z, 0.026, rim);
      put(
        new T.OctahedronGeometry(0.022, 1).scale(1, 0.76, 1),
        gem,
        socket.x,
        socket.y + 0.013,
        socket.z,
      );
      const tip = point(1, 0);
      pin(tip.x, tip.z, 0.014, tip.y, core);
    }
    // Curling blossom sprays and angular silver lightning traced into the blade.
    for (let i = 0; i < 4; i++) {
      const z = -0.35 + i * 0.31;
      if (thunder) {
        const r = 0.133 - 0.011 * i;
        wire(
          [
            p(r - 0.008, 0.045, z),
            p(r - 0.047, 0.046, z + 0.094),
            p(r, 0.047, z + 0.064),
            p(r - 0.023, 0.047, z + 0.209),
          ],
          0.0046,
          rim,
          26,
          6,
        );
        wire(
          [
            p(r - 0.006, 0.045, z + 0.096),
            p(r + 0.025, 0.045, z + 0.057),
            p(r - 0.019, 0.046, z + 0.189),
          ],
          0.0026,
          accent,
          20,
        );
        put(new T.OctahedronGeometry(0.016, 0).scale(1, 0.56, 1.92), core, r * side, 0.047, z);
      } else {
        const cx = 0.093 + 0.015 * sin(i * 3.4),
          cz = z + 0.06;
        for (let k = 0; k < 5; k++) {
          const phi = k * PI * 0.4 + 0.57 * i;
          const petal = (u, b) =>
            p(
              cx + 0.015 * (u * cos(phi) - b * sin(phi)),
              0.054 + u * 0.003,
              cz + 0.015 * (u * sin(phi) + b * cos(phi)),
            );
          wire(
            [
              petal(0.07, 0),
              petal(0.95, 0.62),
              petal(1.95, 0.33),
              petal(1.92, -0.35),
              petal(0.96, -0.61),
              petal(0.06, 0),
            ],
            0.0031,
            i % 2 ? lacquer : accent,
            25,
            6,
          );
        }
        pin(side * cx, cz, 0.011, 0.06, rim);
        wire(
          [
            p(cx, 0.055, cz),
            p(cx - 0.019, 0.057, cz + 0.062),
            p(cx + 0.016, 0.056, cz + 0.147),
            p(cx - 0.016, 0.055, cz + 0.234),
          ],
          0.0029,
          lacquer,
          28,
        );
      }
    }
    // Suspended drop charms below both guard wings.
    const x = 0.34 * side;
    for (let i = 0; i < 6; i++) {
      put(
        new T.TorusGeometry(0.022, 0.0043, 6, 15).rotateY(i % 2 ? 1.37 : 0),
        rim,
        x,
        0.046 - 0.033 * i,
        -0.678,
      );
    }
    put(new T.OctahedronGeometry(0.048, 1).scale(1, 1.99, 1), gem, x, -0.224, -0.678);
    put(new T.TorusGeometry(0.075, 0.006, 7, 28).scale(1, 1.47, 1), rim, x, -0.224, -0.678);
  }
  // The underside stays visible when banking, with a second setting below the grip.
  for (const z of [-0.72, end]) {
    const r = z === end ? 0.077 : 0.143;
    bezel(0, -0.052, z, r, rim);
    for (let i = 0; i < 12; i++) {
      const t = (i * PI) / 6;
      const d = (a, k, h) => v(r * k * cos(a), h, z + r * k * sin(a));
      wire(
        [
          d(t - 0.18, 0.008, -0.06),
          d(t - 0.24, 0.71, -0.086),
          d(t, 1, -0.053),
          d(t + 0.24, 0.71, -0.086),
          d(t + 0.18, 0.008, -0.06),
        ],
        0.0044,
        i % 2 ? enamel : rim,
        21,
      );
    }
    put(new T.OctahedronGeometry(0.071, 1).scale(1, 0.72, 1), gem, 0, -0.067, z);
  }
  const y = thunder ? 0.113 : 0.16;
  bezel(0, y, -0.72, 0.148, rim);
  for (let j = 0; j < 16; j++) {
    const t = (j * PI) / 8;
    const x = 0.148 * cos(t),
      z = -0.72 + 0.148 * sin(t);
    pin(x, z, j % 4 ? 0.009 : 0.017, y + 0.007, j % 4 ? rim : core);
  }
  if (thunder)
    put(new T.OctahedronGeometry(0.082, 1).scale(0.74, 0.59, 1.17), gem, 0, 0.159, -0.72);
  else put(new T.OctahedronGeometry(0.047, 1), gem, 0, 0.177, -0.745);
}
