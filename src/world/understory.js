import { river, breadth, districts, road } from "./atlas.js";
import * as T from "three";
import { leafMap, random, wind } from "./grove.js";
const { sin, cos, PI } = Math;
const vec = (...args) => new T.Vector3(...args);
const up = vec(0, 1, 0);
const radial = (a) => vec(cos(a), 0, sin(a));

// Each ribbon follows a bowed midrib. A crease catches the sun as the tip bends.
export function plant(kind, distant = false) {
  const pos = [],
    colors = [],
    indices = [],
    rand = random(271 + kind);
  function ribbon(start, dir, lift, arch, width, color, n = 5, stem = false) {
    if (distant) n = stem ? 2 : Math.min(2, n);
    const side = dir.clone().normalize().cross(up);
    const k = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const p = start
        .clone()
        .addScaledVector(dir, t)
        .addScaledVector(up, lift * t + arch * sin(PI * t));
      const r = width * (stem ? 1 : 0.02 + sin(PI * (0.065 + 0.935 * t)) ** 0.67);
      for (let i = -1; i <= 1; i += distant ? 2 : 1) {
        const q = p.clone().addScaledVector(side, i * r);
        if (!i) q.y += r * 0.41;
        pos.push(q.x, q.y, q.z);
        colors.push(
          ...new T.Color(color).multiplyScalar((0.61 + 0.62 * t) * (i === 0 ? 1.13 : 1)).toArray(),
        );
      }
      if (j === n) break;
      if (distant) {
        const a = k + 2 * j;
        indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        continue;
      }
      for (let i = 0; i < 2; i++) {
        const a = k + 3 * j + i;
        indices.push(a, a + 1, a + 3, a + 3, a + 1, a + 4);
      }
    }
  }
  if (kind === 0 || kind === 3) {
    for (let i = 0; i < 24; i++) {
      const a = i * 2.4,
        d = 0.06 + rand() * 0.42;
      ribbon(
        radial(a).multiplyScalar(0.06),
        radial(a).multiplyScalar(d),
        (0.92 - d * 1.75) * (0.6 + 0.38 * rand()),
        d * 0.53,
        kind ? 0.01 : 0.021,
        i % 3 ? 0x88a640 : 0x4e7934,
      );
    }
    if (kind === 3) {
      for (let j = 0; j < 5; j++) {
        const a = j * 2.4,
          h = 0.78 + rand() * 0.46,
          d = radial(a).multiplyScalar(0.23);
        ribbon(vec(), d, h, 0.04, 0.006, 0xa4a24e, 4, true);
        for (let i = 0; i < 19; i++) {
          const p = d
            .clone()
            .multiplyScalar(1 + i * 0.016)
            .addScaledVector(up, h + i * 0.012);
          ribbon(
            p,
            radial(a + i * 2.4).multiplyScalar(0.048 + rand() * 0.031),
            0.074,
            0.019,
            0.014,
            0xffdea1,
            2,
          );
        }
      }
    }
  } else if (kind === 1) {
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        d = radial(a).multiplyScalar(0.45 + rand() * 0.23),
        h = 0.12 + rand() * 0.31;
      ribbon(vec(), d, h, 0.156, 0.008, 0x638026, 7, true);
      for (let j = 0; j < 12; j++) {
        const t = 0.12 + j * 0.073;
        const p = d
          .clone()
          .multiplyScalar(t)
          .addScaledVector(up, h * t + 0.156 * sin(t * PI));
        for (const side of [-1, 1])
          ribbon(
            p,
            radial(a + side * 1.21).multiplyScalar(0.125 * (1 - t * t)),
            0.037,
            0.02,
            0.021 * (1 - t * t),
            0x779a32,
            3,
          );
      }
    }
  } else {
    const petal = [0xffeddd, 0xffad19, 0xe499a3][kind === 2 ? 0 : kind - 3];
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4,
        h = 0.23 + rand() * 0.28,
        d = radial(a).multiplyScalar(0.13 + rand() * 0.21);
      ribbon(vec(), d, h, 0.008, 0.005, 0x6c8c2b, 4, true);
      for (let i = 1; i <= 6; i++) {
        const t = i / 8;
        ribbon(
          d
            .clone()
            .multiplyScalar(t)
            .addScaledVector(up, h * t),
          radial(a + 2.4 * i).multiplyScalar(0.091),
          0.036,
          0.027,
          0.022,
          0x678227,
          3,
        );
      }
      const p = d.clone().addScaledVector(up, h);
      for (let i = 0; i < 16; i++) {
        const b = i * 2.4,
          r = 0.059 + rand() * 0.034;
        ribbon(p, radial(b).multiplyScalar(r), 0.026 + sin(b + a) * 0.042, 0.016, 0.015, petal, 4);
      }
      for (let i = 0; i < 9; i++)
        ribbon(p, radial(i * 2.4).multiplyScalar(0.022), 0.031, 0.007, 0.012, 0xff9305, 2);
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

export function understory(scene, time, height, pool, blocked) {
  const rand = random(123);
  const sets = Array.from({ length: 6 }, () => []);
  const obj = new T.Object3D();
  function place(k, x, z, s) {
    if (Math.hypot(x - 4.54, z - 11.65) < 0.62) return;
    if (
      (Math.abs(z) < 3.93 && Math.abs(x) < 5.04) ||
      (Math.abs(x - 0.8) < 1.93 && z > 0 && z < 5) ||
      pool(x, z) < 0.99
    )
      return;
    obj.position.set(x, height(x, z) - 0.024, z);
    obj.rotation.y = rand() * 6.28;
    obj.scale.setScalar(s);
    obj.updateMatrix();
    sets[k].push(obj.matrix.clone());
  }
  for (let i = 0; i < 220; i++) {
    const a = i * 2.4,
      r = 1.01 + rand() * 0.3;
    const x = 1 + 6.44 * r * cos(a),
      z = 8.45 + 3.51 * r * sin(a);
    if (x > -0.95 && x < 2.48 && z < 6.4) continue;
    place(i % 6 ? 0 : 1, x, z, 0.34 + rand() * 0.82);
  }
  for (const [x, z, k] of [
    [-4.88, 5.46, 2],
    [4.19, 5.23, 4],
    [6.36, 6.43, 2],
    [7.28, 5.72, 5],
    [-2.72, 4.95, 4],
    [-6.5, 6.84, 5],
    [4.68, 11.53, 2],
    [-5, 9, 2],
    [5.77, -1, 4],
    [6.24, 3.78, 5],
    [8.3, 4.61, 2],
    [-7.7, 4.1, 4],
  ]) {
    for (let i = 0; i < 12; i++) {
      const u = x + rand() * 1.32 - 0.66,
        v = z + rand() * 0.84 - 0.42;
      place(i % 3 ? k : 0, u, v, 0.73 + rand() * 0.59);
    }
  }
  for (let i = 0; i < 1000; i++) {
    const a = i * 2.4,
      r = 12 + rand() ** 2 * 31,
      x = r * cos(a),
      z = r * sin(a);
    if (!blocked(x, z) && !(z > 10 && z < 25 && x > -1 && x < 17))
      place(i % 6 ? 0 : 3, x, z, 0.73 + rand() * 0.72);
  }
  for (let i = 0; i < 64; i++)
    place(i % 3 ? 0 : 1, 6.96 + rand() * 3 - 1.5, 4.11 + rand() * 2 - 1, 0.82 + rand() * 0.68);
  // Reuse the same wind and LOD system outside the study. Keep the main axis clear.
  for (const [idx, [x, z, , w]] of districts.entries()) {
    const alongX = idx < 4;
    for (let i = 0; i < Math.floor(w * 5); i++) {
      const u = (rand() - 0.5) * (alongX ? 1.85 * w : 61);
      if (alongX && Math.abs(Math.abs(u) - 32) < 3.15) continue;
      if (!alongX && u < -6) continue;
      const side = rand() > 0.5 ? 1 : -1;
      const d = (2.86 + rand() * 0.49) * side;
      const a = alongX ? x + u : x + d,
        b = alongX ? z + d : z + u;
      if (road(a, b) < 2.78) continue;
      if (i % 6 === 0) place([2, 4, 5][idx % 3], a, b, 0.48 + rand() * 0.36);
      else place(i % 5 ? 0 : 1, a, b, 0.31 + rand() * 0.55);
    }
  }
  for (let i = 0; i < 1450; i++) {
    const z = rand() * 473 - 191,
      x = river(z) + (breadth(z) + 3.92 + rand() * 3.5) * (i % 2 ? 1 : -1);
    if (height(x, z) < -14.48 || blocked(x, z)) continue;
    place(i % 8 === 0 ? 3 : i % 13 === 0 ? 4 : 0, x, z, 0.58 + 1.09 * rand());
  }
  for (let i = 0; i < 1600; i++) {
    const a = rand() * PI * 2,
      r = 45 + rand() * 285,
      x = cos(a) * r,
      z = sin(a) * r;
    if (blocked(x, z) || height(x, z) < -13.91) continue;
    for (let j = 0; j < 4; j++)
      place(j ? 0 : i % 4 ? 1 : 2, x + rand(), z + rand(), 0.5 + rand() * 0.93);
  }
  // Layered banks of grasses, ferns and peonies under the temple maples.
  const edge = random(298);
  for (const [idx, [x, z, , w]] of districts.entries()) {
    const town = idx < 4;
    for (let j = 0; j < (town ? 64 : 74); j++) {
      const along = town ? (edge() - 0.5) * w * 1.76 : edge() * 39 - 3;
      const across = (j % 2 ? 1 : -1) * (3.45 + edge() * (town ? 1.72 : 5.43));
      const x0 = x + (town ? along : across),
        z0 = z + (town ? across : along);
      if (road(x0, z0) < 3.14 || height(x0, z0) < -14.4) continue;
      for (let k = 0; k < (town ? 6 : 11); k++) {
        const a = k * 2.4,
          r = edge() * 1.63,
          u = x0 + r * cos(a),
          v = z0 + r * sin(a);
        if (road(u, v) < 2.87 || height(u, v) < -14.46) continue;
        const kind = k < 2 ? [2, 4, 5][j % 3] : k % 4 ? 0 : 1;
        place(kind, u, v, (0.47 + edge() * 0.565) * (town ? 0.64 : 1.075));
      }
    }
  }
  // Small tufts break the bare spaces between the roots in the forest.
  for (let j = 0; j < 2300; j++) {
    const x = edge() * 594 - 297,
      z = edge() * 594 - 297;
    if (blocked(x, z) || height(x, z) < -13.6 || Math.hypot(x, z) < 36) continue;
    for (let k = 0; k < 5; k++)
      place(k === 0 && j % 4 === 0 ? 3 : 0, x + edge() * 3, z + edge() * 2, 0.51 + edge());
  }
  const mat = wind(
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
    time,
    0.063,
  );
  sets.forEach((list, k) => {
    const inst = new T.InstancedMesh(plant(k), mat, list.length);
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.userData = {
      proxy: plant(k, true),
      detail: k === 0 ? 8 : 12,
      range: k === 0 ? 33 : 46,
      reflect: false,
    };
    inst.receiveShadow = true;
    inst.castShadow = k !== 0 && k !== 3;
    scene.add(inst);
  });
  const litter = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshLambertMaterial({ map: leafMap(), alphaTest: 0.36, side: T.DoubleSide }),
    450 + 260 * districts.length,
  );
  let n = 0;
  for (let i = 0; i < 450; i++) {
    const x = 6.87 + (rand() - 0.63) * 12,
      z = 3.8 + (rand() - 0.43) * 11;
    if (
      pool(x, z) < 1.13 ||
      (Math.abs(x) < 5 && Math.abs(z) < 3.87) ||
      (Math.abs(x - 0.8) < 1.7 && z < 5)
    )
      continue;
    obj.position.set(x, height(x, z) + 0.007, z);
    obj.rotation.set(-PI / 2, 0, rand() * 6.28);
    obj.scale.setScalar(rand() * 0.12 + 0.1);
    obj.updateMatrix();
    litter.setMatrixAt(n, obj.matrix);
    litter.setColorAt(n++, new T.Color(i % 2 ? 0xd7560c : 0xb52e0f));
  }
  for (const [index, [x, z, y, w]] of districts.entries()) {
    for (let i = 0; i < 260; i++) {
      const u = (rand() - 0.5) * (index < 4 ? w * 1.84 : 52);
      const side = i % 2 ? 1 : -1;
      const d = side * (2.064 - rand() ** 3 * 1.97);
      const px = index < 4 ? x + u : x + d,
        pz = index < 4 ? z + d : z + u;
      if (Math.abs(height(px, pz) - y) > 0.04) continue;
      obj.position.set(px, y + 0.055, pz);
      obj.rotation.set(-PI / 2, 0.031 * rand(), rand() * 6.28);
      obj.scale.setScalar(0.087 + rand() * 0.117);
      obj.updateMatrix();
      litter.setMatrixAt(n, obj.matrix);
      litter.setColorAt(n++, new T.Color([0xe98624, 0xa43813, 0xc65827, 0xd5a545][i % 4]));
    }
  }
  litter.userData = { range: 30, reflect: false };
  litter.count = n;
  litter.receiveShadow = true;
  scene.add(litter);
}
