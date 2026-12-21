import { snowline } from "./alpine.js";
import { rockSurface } from "./surfaces.js";
import * as T from "three";
import { bank, stream, gates, seam, path } from "./pass.js";
import { random } from "./grove.js";
import { weather } from "./weather.js";
const { abs, sin, cos } = Math;
const { smoothstep: s } = T.MathUtils;
export async function autumn(scene, time, put, box, round, stone, height, rock, soft, yieldUI) {
  const rng = random(1537);
  const z = (d) => -seam - d;
  const stride = soft ? 4 : 2;
  const c = new T.Color();
  // Longitudinal tiles bound the view and the shadow pass on the old side.
  for (let n = 0; n < 8; n++) {
    const w = 768 / stride,
      h = 96 / stride;
    const g = new T.PlaneGeometry(1, 1, w, h),
      col = [];
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const x = i * stride - 384,
          d = 96 * n + j * stride,
          y = height(x, z(d)),
          a = j * (w + 1) + i;
        g.attributes.position.setXYZ(a, x, y, z(d));
        g.attributes.uv.setXY(a, x / 9, d / 9);
        const v =
          0.48 +
          0.27 * sin(x * 0.28 + cos(d * 0.14)) +
          0.15 * cos(x * 0.19 + d * 0.16) +
          0.16 * rng();
        c.set(0xcc8835)
          .lerp(new T.Color(0xedc75b), v)
          .lerp(new T.Color(0x886143), 1 - s(path(x, d), 0.75, 1.98));
        c.lerp(new T.Color(0x866338), s(d, 218, 255));
        c.lerp(
          new T.Color(0x516049),
          Math.max(
            1 - s(d, 0, 45),
            s(y, 49, 88) * (d > 88 ? 1 : s(abs(x + 50), 10, 49)),
            s(d, 315, 350),
          ),
        );
        if (y < 22) c.set(0x386465);
        col.push(...c.multiplyScalar(0.88 + 0.35 * v).toArray());
      }
    for (let k = 0; k < g.index.count; k += 3) {
      const a = g.index.array;
      [a[k], a[k + 1]] = [a[k + 1], a[k]];
    }
    g.computeVertexNormals();
    for (let i = 0; i < col.length / 3; i++) {
      let ny = Math.max(0, g.attributes.normal.getY(i));
      c.fromArray(col, i * 3)
        .lerp(new T.Color(0x485865), 1 - s(ny, 0.26, 0.84))
        .multiplyScalar(0.38 + 0.62 * ny)
        .toArray(col, 3 * i);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    const exposure = new Float32Array(col.length / 3);
    for (let i = 0; i < exposure.length; i++) {
      const x = g.attributes.position.getX(i),
        d = -g.attributes.position.getZ(i) - seam;
      exposure[i] =
        0.93 - 0.21 * s(d, 320, 348) * (1 - s(d, 500, 552)) + 0.07 * sin(x * 0.11 + d * 0.096);
    }
    g.setAttribute("exposure", new T.BufferAttribute(exposure, 1));
    const ground = new T.Mesh(
      g,
      rockSurface(
        new T.MeshLambertMaterial({ map: rock, vertexColors: true }),
        scene.userData.mineralField,
        true,
      ),
    );
    if (n >= 4) snowline(ground.material, scene.userData.daylight);
    ground.receiveShadow = true;
    scene.add(ground);
  }
  await yieldUI();
  const lamp = new T.SphereGeometry(1, 14, 10);
  function light(x, y, d, r) {
    put(lamp, "lantern", 0xffb239, x, y, z(d), r, 0.46, r);
    for (const k of [-1, 1])
      put(round, "metal", 0x4a2b21, x, y + k * 0.42, z(d), r * 0.64, 0.09, r * 0.64);
  }
  for (const side of [-1, 1]) {
    for (const d of [57, 61, 65]) {
      const x = -50 + side * (4.9 + 0.66 * (d - 57)),
        y = height(x, z(d));
      for (const [dy, r, h] of [
        [0.12, 0.47, 0.3],
        [0.52, 0.2, 0.69],
        [0.89, 0.45, 0.12],
        [1.56, 0.5, 0.14],
        [1.68, 0.28, 0.13],
        [1.83, 0.09, 0.24],
      ])
        put(round, "stone", 0x695a47, x, y + dy, z(d), r, h, r);
      put(box, "glow", 0xffcd66, x, y + 1.2, z(d), 0.49, 0.59, 0.49);
      for (const dx of [-0.25, 0.25])
        for (const dz of [-0.25, 0.25])
          put(box, "wood", 0x35180c, x + dx, y + 1.2, z(d) + dz, 0.07, 0.61, 0.07);
    }
    const x = -50 + side * 7.7,
      y = height(x, z(65));
    put(round, "timber", 0x722111, x, y + 1.93, z(65), 0.125, 4.47, 0.125);
    put(box, "timber", 0x49241b, x - side * 0.87, y + 3.76, z(65), 3.46, 0.16, 0.18);
    for (const u of [0.72, 1.93]) light(x - side * u, y + 3.1, 65, 0.305);
    put(box, "plain", 0xa00f0b, x, y + 2.26, z(65), 0.42, 2.65, 0.04);
  }
  for (const d of gates) {
    const x = stream(d),
      y = Math.max(20, height(x, z(d)));
    for (const side of [-1, 1]) {
      for (const [dy, r, h, mat, tint] of [
        [4, 0.52, 17, "timber", 0xb3310e],
        [0.3, 0.77, 5, "stone", 0x353331],
        [2.8, 0.68, 0.38, "metal", 0xd7a040],
        [11.8, 0.71, 0.45, "metal", 0xeeb64d],
      ])
        put(round, mat, tint, x + side * 9, y + dy, z(d), r, h, r);
      for (const dx of [6.9, 10.9]) light(x + side * dx, y + 10.49, d, 0.44);
    }
    for (const [dy, w, h, tint] of [
      [10.95, 23, 0.55, 0x9c200c],
      [12.1, 26, 0.86, 0x89220a],
      [12.67, 27, 0.38, 0x242231],
    ]) {
      for (let i = -6; i <= 6; i++)
        put(
          box,
          "timber",
          tint,
          x + (i * w) / 13,
          y + dy + Math.pow(i / 6, 4) * 0.63,
          z(d),
          w / 13 + 0.1,
          h,
          1.37,
          0,
          0.016 * i,
        );
    }
    put(box, "metal", 0x321719, x, y + 11.54, z(d) + 0.7, 1.24, 2.21, 0.26);
  }
  for (const d of [365, 403, 449, 489]) {
    const x = stream(d);
    for (let j = -11; j <= 11; j++) {
      const y = 37 + 0.043 * j * j;
      put(box, "plain", 0x31201c, x + 1.92 * j, y, z(d), 2.09, 0.071, 0.073, 0, j * 0.045);
      if (abs(j) < 10) light(x + 1.92 * j, y - 0.58, d, 0.324);
    }
  }
  for (let i = 0; i < 900; i++) {
    const d = 119 + rng() * 426,
      side = i % 2 ? 1 : -1,
      cliff = d > 338,
      x = bank(d) + side * (cliff ? 19 + rng() * 8 : 6 + rng() * 4);
    const h = height(x, z(d)),
      r = cliff ? 1.8 + rng() * 4 : 0.51 + rng() * 1.3;
    put(
      stone,
      "stone",
      cliff ? 0x617279 : 0x80765a,
      x,
      h,
      z(d),
      r,
      r * (cliff ? 2.7 : 0.72),
      r * 1.5,
      d,
    );
  }
  meadow(scene, time, height, soft, rng);
  await yieldUI();
  weather(scene, time, soft, rng);
}
function meadow(scene, time, height, soft, rng) {
  const g = new T.BufferGeometry(),
    p = [],
    colors = [];
  for (let i = 0; i < 42; i++) {
    const x = (rng() - 0.5) * 2.64,
      z = (rng() - 0.5) * 2.64,
      h = 0.39 + rng() * 0.56,
      a = i * 2.4,
      w = 0.027 + rng() * 0.031;
    const v = (t, k, col) => {
      p.push(
        x + k * w * cos(a) + 0.21 * t * t,
        t * h,
        z + k * w * sin(a) + 0.13 * t * t * sin(x * 4),
      );
      colors.push(...new T.Color(col).toArray());
    };
    v(0, -1, 0x896027);
    v(0.66, -0.75, 0xffc344);
    v(0, 1, 0x71421d);
    v(0.66, -0.75, 0xf1bb52);
    v(1, 0, 0xfff6ca);
    v(0, 1, 0x81522a);
    if (i % 3 === 0) {
      v(0.66, -1, 0xffcf74);
      v(1.14, 0, 0xffedb5);
      v(0.7, 1, 0xf6df9b);
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.wind = time;
    shader.uniforms.day = scene.userData.daylight;
    shader.vertexShader =
      "uniform float wind, day;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
 vec3 transformed=position;
 vec3 loc=instanceMatrix[3].xyz;
 float wave=sin(dot(loc.xz,vec2(.4,.32))-wind*3.+position.x*.22)+.52*sin(loc.z*.15-wind*1.6);
 transformed.x+=position.y*position.y*(.28+.18*wave);
 transformed.y*=1.-smoothstep(43.,79.,distance(cameraPosition,loc));
 vColor.rgb*=mix(vec3(.068,.098,.22),vec3(1.),day)*(.62+wave*.17);`,
      );
  };
  const mesh = new T.InstancedMesh(g, m, 20000),
    o = new T.Object3D();
  mesh.count = 0;
  for (let d = 35; d < 317; d += soft ? 3 : 1.97)
    for (let i = -82; i <= 82; i += soft ? 3 : 1.97) {
      const x = -50 + i + rng(),
        z = -seam - d - rng(),
        h = height(x, z);
      if (
        h < 23 ||
        (d > 228 && d < 315 && abs(i) > 36) ||
        abs(height(x + 1, z) - h) > 1.65 ||
        (d > 96 && path(x, d) < 1.36)
      )
        continue;
      o.position.set(x, h - 0.16, z);
      o.rotation.set(
        Math.atan((height(x, z - 1) - height(x, z + 1)) * 0.5),
        0,
        Math.atan((height(x + 1, z) - height(x - 1, z)) * 0.5),
      );
      o.scale.set(1, 0.68 + 0.58 * rng(), 1);
      o.updateMatrix();
      mesh.setMatrixAt(mesh.count++, o.matrix);
    }
  mesh.userData = { range: 80, reflect: false };
  scene.add(mesh);
}
