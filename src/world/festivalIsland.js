import { stageLights } from "./showtime.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { surfaceShader } from "./surfaces.js";
import * as T from "three";
import { cx, cz, dockZ, deckY as y, towers } from "./festival.js";
import { random } from "./grove.js";
import { tiles, eaveCaps } from "./towns.js";
const { sin, cos, PI } = Math,
  tau = PI * 2;

// One draw for the mountain and one for the complete orbit. Geometry stays
// in island space so strata and moss turn with the satellites.
function stoneSkin(field) {
  return surfaceShader(
    new T.MeshStandardMaterial({ roughness: 0.84, flatShading: true }),
    field,
    `
 vec3 p=localP;
 vec3 N=normalize(upN);
 vec3 weights=pow(abs(N),vec3(3.));
 weights/=dot(weights,vec3(1.));
 vec3 grain=texture2D(field,p.xy*.086).rgb*weights.z+texture2D(field,p.zy*.086).rgb*weights.x+texture2D(field,p.xz*.086).rgb*weights.y;
 vec3 mineral=texture2D(field,p.xz*.017+vec2(p.y*.012,p.y*.006)).rgb;
 float v=p.y+.14*p.x+.06*p.z+mineral.r*.91+.18*grain.g;
 vec3 fault=texture2D(field,vec2((p.x+p.z)*.021,v*.095)).rgb;
 float crack=1.-smoothstep(.015,.067,abs(fault.x+.18*grain.y-.56));
 float bed=smoothstep(.36,.56,fault.r+.08*grain.g);
 vec3 slate=mix(vec3(.026,.043,.062),vec3(.174,.199,.195),clamp(mineral.r+.35*bed-.13,0.,1.));
 slate=mix(slate,vec3(.19,.162,.132),smoothstep(.53,.86,mineral.g)*bed);
 float moss=smoothstep(.65,.86,.21*N.y+.62*mineral.r+.18*grain.g+.15*fault.g)*smoothstep(-30.,-2.,p.y);
 vec3 rock=mix(slate,mix(vec3(.054,.119,.036),vec3(.21,.296,.066),grain.g),moss);
 diffuseColor.rgb=rock*(.64+.45*grain.g+.3*grain.b+.25*bed-.46*crack)*mix(.52,.91,smoothstep(-44.,-6.,p.y));
 `,
  );
}
function loadCrags(stage, orbit, field) {
  let retry = 0;
  const skin = stoneSkin(field);
  return () => {
    if (performance.now() < retry) return;
    retry = Infinity;
    new GLTFLoader()
      .loadAsync("/assets/festival/Cloudroot.glb")
      .then(({ scene }) => {
        const pieces = [];
        scene.updateMatrixWorld(true);
        scene.traverse((o) => {
          if (!o.isMesh) return;
          const geo = o.geometry;
          geo.applyMatrix4(o.matrixWorld);
          geo.computeVertexNormals();
          if (o.name === "Cloudroot") {
            const main = new T.Mesh(geo, skin);
            main.position.set(cx, y, cz);
            main.receiveShadow = true;
            stage.add(main);
            fringes(geo, stage);
          } else pieces.push(geo);
          o.material.dispose();
        });
        const satellites = new T.Mesh(mergeGeometries(pieces), skin);
        orbit.add(satellites);
        for (const g of pieces) g.dispose();
      })
      .catch(() => {
        retry = performance.now() + 5000;
      });
  };
}
// Select actual exposed vertices on the upper lip. Hanging creepers
// descend from these roots and split into progressively finer leaves.
function fringes(geo, stage) {
  const pos = geo.attributes.position,
    rand = random(921),
    verts = [],
    colors = [];
  function triangle(a, b, c, col) {
    verts.push(...a, ...b, ...c);
    colors.push(...col, ...col, ...col);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      h = pos.getY(i),
      z = pos.getZ(i),
      r = Math.hypot(x, z);
    if (h < -11 || r < 47.3 || rand() > 0.15) continue;
    const n = 4 + Math.floor(22 * rand() ** 2),
      u = x / r,
      v = z / r;
    let root = [x, h, z];
    for (let j = 0; j < n; j++) {
      const k = 1 - j / n,
        w = 0.34 * k + 0.05;
      const s = 0.33 * (1 - Math.exp(-j)) + 0.05 * j;
      const b = [
        x + u * s + v * sin(j * 0.45) * 0.13,
        h - j * 0.31,
        z + v * s - u * sin(j * 0.45) * 0.13,
      ];
      if (j) triangle(root, b, [b[0] + 0.085 * v, b[1], b[2] - 0.085 * u], [0.043, 0.071, 0.015]);
      for (let side of [-1, 1]) {
        const l = w * (0.7 + rand());
        const tip = [
          b[0] + v * l * side + u * 0.12,
          b[1] - 0.48 * k,
          b[2] - u * l * side + v * 0.12,
        ];
        triangle(
          b,
          tip,
          [b[0] + u * 0.17, b[1] - 0.52 * k, b[2] + v * 0.17],
          [0.086 * k + 0.02, 0.117 + 0.16 * rand(), 0.028],
        );
      }
      root = b;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const vines = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  vines.position.set(cx, y, cz);
  stage.add(vines);
}

// Chamfered slate paving. Generate only the camera-facing surfaces; the
// continuous mortar bed below also closes the outer circle at the balustrade.
function slabs() {
  const xyz = [],
    uv = [],
    shade = [],
    idx = [],
    rand = random(418);
  for (let row = -55; row <= 55; row++) {
    for (let col = -36; col <= 36; col++) {
      const x = (col + 0.5 * (row % 2)) * 1.36,
        z = row * 0.88;
      if (Math.hypot(x, z) > 48.99) continue;
      const start = xyz.length / 3,
        top = rand() * 0.005,
        lum = 0.76 + rand() * 0.27;
      for (const [gap, level, k] of [
        [0.006, -0.038, 0.32],
        [0.009, -0.015, 0.63],
        [0.025, 0, 1],
      ]) {
        const w = 0.68 - gap,
          d = 0.44 - gap,
          b = 0.023;
        for (const [u, v] of [
          [-w + b, -d],
          [w - b, -d],
          [w, -d + b],
          [w, d - b],
          [w - b, d],
          [-w + b, d],
          [-w, d - b],
          [-w, -d + b],
        ]) {
          const a = x + u,
            c = z + v;
          xyz.push(a, -c, level + top);
          uv.push(0.5 + a / 98, 0.5 - c / 98);
          shade.push(lum * k, lum * k, lum * k);
        }
      }
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        for (let t = start; t < start + 16; t += 8)
          idx.push(t + i, t + j + 8, t + j, t + i, t + i + 8, t + j + 8);
        if (i > 0 && i < 7) idx.push(start + 16, start + i + 17, start + i + 16);
      }
    }
  }
  const geo = new T.BufferGeometry();
  for (const [name, a, size] of [
    ["position", xyz, 3],
    ["uv", uv, 2],
    ["color", shade, 3],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(a, size));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function slateMaterial(map, field) {
  const material = new T.MeshStandardMaterial({
    map,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.045,
  });
  return surfaceShader(
    material,
    field,
    `
 vec2 p=localP.xy;
 vec3 stone=texture2D(field,p*.106).rgb;
 vec3 fine=texture2D(field,p*.49).rgb;
 vec3 broad=texture2D(field,p*.024).rgb;
 float fissure=abs(stone.r+.094*fine.g+.17*broad.g-.64);
 float seam=1.-smoothstep(.001,.018+fwidth(fissure)*.42,fissure);
 float veining=smoothstep(.41,.61,stone.r+.13*fine.g);
 float gold=smoothstep(.14,.53,diffuseColor.r-diffuseColor.b);
 vec3 tone=mix(vec3(.58,.68,.78),vec3(.99,.955,.87),broad.r);
 float grain=.56+.39*stone.g+.21*fine.b+.16*veining+.26*broad.g;
 diffuseColor.rgb*=mix(tone*(grain-.21*seam+.32*(fine.r-.5)),vec3(.82,.71,.46)*(.78+.37*stone.g),gold);
 diffuseColor.rgb*=1.-.36*smoothstep(28.,44.,length(p));
 `,
  );
}

function terrace(soft, field) {
  const c = document.createElement("canvas");
  c.width = c.height = soft ? 1536 : 4096;
  const p = c.getContext("2d"),
    rand = random(197);
  p.translate(c.width / 2, c.height / 2);
  p.scale(c.width / 98, c.height / 98);
  p.fillStyle = "#59757c";
  p.fillRect(-49, -49, 98, 98);
  p.fillStyle = "#bac4c5";
  p.fillRect(-49, -49, 98, 98);
  for (let i = 0; i < 38000; i++) {
    p.fillStyle = i % 2 ? "#133d4812" : "#fffdea18";
    p.fillRect(rand() * 98 - 49, rand() * 98 - 49, rand() * 0.28, 0.04);
  }
  function ring(r, w, c) {
    p.strokeStyle = c;
    p.lineWidth = w;
    p.beginPath();
    p.arc(0, 0, r, 0, tau);
    p.stroke();
  }
  const gold = "#ffe097",
    teal = "#18535e";
  for (const r of [7, 19, 25, 32, 47]) {
    ring(r, 1.12, teal);
    ring(r, 0.09, gold);
    for (const s of [-1, 1]) {
      ring(r + s * 0.52, 0.1, "#e4b060");
      ring(r + s * 0.72, 0.07, "#fff0bd");
    }
    for (let i = 0; i < Math.round(r) * 6; i++) {
      p.rotate(tau / (Math.round(r) * 6));
      p.fillStyle = gold;
      p.fillRect(-0.048, r - 0.29, 0.096, 0.58);
    }
  }
  for (const [n, r, h, w] of [
    [12, 0, 6.4, 2.4],
    [16, 8, 10, 3.3],
    [24, 20, 4.2, 1.9],
    [32, 33, 12, 3.2],
  ]) {
    for (let i = 0; i < n; i++) {
      p.rotate(tau / n);
      p.save();
      p.translate(0, r);
      p.beginPath();
      p.moveTo(0, 0);
      p.bezierCurveTo(-w, h * 0.55, -w * 0.56, h * 0.68, 0, h);
      p.bezierCurveTo(w * 0.56, h * 0.68, w, h * 0.55, 0, 0);
      p.fillStyle = i % 2 ? "#1e526852" : "#39757879";
      p.fill();
      p.strokeStyle = gold;
      p.lineWidth = 0.054;
      p.stroke();
      p.beginPath();
      p.moveTo(0, h * 0.12);
      p.lineTo(-0.38 * w, h * 0.61);
      p.lineTo(0, h * 0.88);
      p.lineTo(0.38 * w, h * 0.61);
      p.closePath();
      p.stroke();
      p.restore();
    }
  }
  for (let i = 0; i < 8; i++) {
    p.rotate(PI / 4);
    p.save();
    p.translate(0, 28.5);
    p.rotate(PI / 4);
    p.fillStyle = teal;
    p.fillRect(-2, -2, 4, 4);
    p.strokeRect(-1.8, -1.8, 3.6, 3.6);
    p.rotate(-PI / 4);
    p.fillStyle = gold;
    p.font = "bold 2.4px serif";
    p.textAlign = "center";
    p.fillText("乾兑离震巽坎艮坤"[i], 0, 0.82);
    p.restore();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return slateMaterial(map, field);
}

export function festivalIsland(scene, time, put, box, round, soft) {
  const rand = random(2178);
  const stage = new T.Group();
  scene.add(stage);
  function add(g, m, x, h, z) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, h, z);
    stage.add(mesh);
    return mesh;
  }
  const disk = add(slabs(), terrace(soft, scene.userData.mineralField), cx, y, cz);
  disk.rotation.x = -PI / 2;
  disk.receiveShadow = true;
  const roof = tiles(24),
    caps = eaveCaps(),
    lantern = new T.SphereGeometry(1, 10, 8);
  roof.userData = { range: 255, proxy: tiles(16), detail: 61 };
  caps.userData.range = 104;
  const gold = 0xe1a253,
    red = 0x992f22,
    ink = 0x23475a,
    ivory = 0xffefce;
  const ring = new T.TorusGeometry(1, 0.022, 7, 100);
  const rim = new T.CylinderGeometry(1, 1, 1, 128);
  // South approach. Leave the original procession gate open to pedestrians.
  for (const [r, h, c] of [
    [9, -0.8, ink],
    [8.85, -0.36, gold],
    [8.72, -0.21, 0x436765],
  ])
    put(rim, "stone", c, cx, y + h, dockZ, r, 0.41, r);
  for (const r of [2.1, 6.9, 7.5, 8.45]) {
    const line = add(
      new T.TorusGeometry(r, 0.046, 6, 96),
      new T.MeshBasicMaterial({ color: 0xffde8b }),
      cx,
      y + 0.04,
      dockZ,
    );
    line.rotation.x = PI / 2;
  }
  for (let i = 0; i < 40; i++) {
    const a = (i * tau) / 40;
    put(box, "metal", gold, cx + sin(a) * 7.2, y + 0.04, dockZ + cos(a) * 7.2, 0.09, 0.05, 0.53, a);
    if (i % 5 === 0 && i !== 20) {
      const x = cx + sin(a) * 8.57,
        z = dockZ + cos(a) * 8.57;
      put(round, "stone", ivory, x, y + 0.55, z, 0.21, 1.1, 0.21);
      put(lantern, "glow", 0xffcf73, x, y + 1.22, z, 0.28, 0.38, 0.28);
    }
  }
  for (let i = 0; i < 9; i++) {
    put(
      box,
      "stone",
      i % 2 ? 0x76918a : 0x849d94,
      cx,
      y - 0.25,
      cz + 48 + i * 0.5,
      6.6,
      0.49,
      0.493,
    );
    for (const s of [-1, 1])
      put(box, "metal", gold, cx + 3.18 * s, y + 0.08, cz + 48 + i * 0.5, 0.13, 0.18, 0.5);
  }
  const sign = document.createElement("canvas");
  sign.width = 512;
  sign.height = 128;
  const brush = sign.getContext("2d");
  brush.textAlign = "center";
  brush.fillStyle = "#fff0bf";
  brush.font = "bold 72px serif";
  brush.fillText("停 云 台", 256, 88);
  const marker = new T.Sprite(
    new T.SpriteMaterial({ map: new T.CanvasTexture(sign), depthWrite: false }),
  );
  marker.position.set(cx, y + 4.3, dockZ);
  marker.scale.set(8, 2, 1);
  stage.add(marker);
  for (const [h, r, s, c] of [
    [-0.63, 49, 1.17, 0x556569],
    [-1.32, 49.36, 0.3, gold],
    [-1.75, 49, 0.6, ink],
    [-2.2, 48.5, 0.26, gold],
  ])
    put(rim, "plain", c, cx, y + h, cz, r, s, r);
  for (let i = 0; i < 128; i++) {
    if (i < 2 || i >= 126) continue;
    const a = (i * tau) / 128,
      x = cx + 48 * sin(a),
      z = cz + 48 * cos(a);
    put(round, "stone", ivory, x, y + 0.65, z, 0.18, 1.3, 0.18);
    put(lantern, i % 4 ? "metal" : "glow", i % 4 ? gold : 0xffcf73, x, y + 1.36, z, 0.2, 0.25, 0.2);
    for (const h of [0.32, 0.98])
      put(
        box,
        "stone",
        ivory,
        cx + 48 * sin(a + PI / 128),
        y + h,
        cz + 48 * cos(a + PI / 128),
        2.39,
        0.15,
        0.16,
        a + PI / 128,
      );
  }
  // Towers are laid out on the same circular axis as the collision footprints.
  for (const { x, z, a, w, tiers } of towers) {
    const piece = (g, m, c, u, v, k, s, h, d, angle = 0) =>
      put(
        g,
        m,
        c,
        x + cos(a) * u + sin(a) * k,
        y + v,
        z - sin(a) * u + cos(a) * k,
        s,
        h,
        d,
        a + angle,
      );
    piece(box, "stone", 0x728588, 0, 0.46, 0, 2 * w, 0.92, w * 1.55);
    for (let k = 0; k < 6; k++) {
      const zStep = w * 0.85 + (5 - k) * 0.33;
      piece(box, "stone", 0xb6ad99, 0, 0.079 * (k + 1), zStep, w * 0.86, (k + 1) * 0.158, 0.36);
      piece(box, "stone", 0xe2cda9, 0, (k + 1) * 0.158, zStep + 0.156, w * 0.862, 0.052, 0.074);
    }
    for (const h of [0.15, 0.72, 0.89])
      piece(box, "stone", 0xc6bea7, 0, h, 0, w * 2.048, 0.11, w * 1.62);
    for (let j = 0; j < tiers; j++) {
      const r = w * (1 - j * 0.12),
        base = 0.92 + j * 4.6;
      piece(box, "timber", 0x582e24, 0, base + 1.82, 0, 1.53 * r, 3.6, r * 1.24);
      for (const face of [-1, 1]) {
        piece(box, "glow", 0xd4a468, 0, base + 1.94, face * r * 0.632, 1.44 * r, 2.35, 0.06);
        for (let i = -8; i <= 8; i++)
          piece(
            box,
            "plain",
            i % 4 ? 0x593025 : red,
            i * r * 0.093,
            base + 1.95,
            face * r * 0.65,
            i % 4 ? 0.075 : 0.27,
            3.65,
            0.25,
          );
        for (const h of [1.25, 2.81, 3.42])
          piece(box, "plain", 0x643324, 0, base + h, face * r * 0.66, r * 1.55, 0.12, 0.19);
        for (const s of [-1, 1]) {
          piece(round, "plain", red, r * 0.84 * s, base + 1.8, face * r * 0.73, 0.22, 3.6, 0.22);
          for (const h of [0.28, 3.24])
            piece(round, "metal", gold, r * 0.84 * s, base + h, face * r * 0.73, 0.27, 0.24, 0.27);
          piece(lantern, "glow", 0xff9f3e, s * r, base + 2.96, face * r * 0.86, 0.3, 0.54, 0.3);
          piece(round, "plain", red, s * r, base + 2.25, face * r * 0.86, 0.057, 0.7, 0.057);
        }
      }
      // Solid balconies, recessed lattice panels, roof brackets and layered sill.
      const wood = 0x532d26;
      for (const face of [-1, 1]) {
        piece(box, "timber", wood, 0, base + 0.09, face * r * 0.786, r * 1.98, 0.24, r * 0.34);
        for (const h of [0.22, 0.92])
          piece(box, "timber", 0x863f2b, 0, base + h, face * r * 0.919, r * 1.92, 0.092, 0.114);
        for (let n = -10; n <= 10; n++) {
          if (!j && Math.abs(n) < 3) continue;
          piece(
            box,
            "timber",
            wood,
            n * r * 0.092,
            base + 0.546,
            face * r * 0.919,
            n % 5 ? 0.052 : 0.13,
            0.76,
            0.09,
          );
          if (n % 5 === 0)
            piece(
              lantern,
              "metal",
              gold,
              n * r * 0.092,
              base + 1,
              face * r * 0.919,
              0.079,
              0.12,
              0.079,
            );
        }
        for (let k = -3; k <= 3; k++) {
          const u = k * r * 0.236;
          piece(box, "timber", 0x6c3820, u, base + 3.24, face * r * 0.79, 0.19, 0.31, r * 0.45);
          piece(box, "metal", gold, u, base + 3.47, face * r * 0.94, 0.47, 0.14, 0.21);
          piece(box, "timber", red, u, base + 3.61, face * r * 0.88, 0.72, 0.16, 0.42);
        }
        for (const h of [1.49, 1.85, 2.25, 2.62])
          piece(box, "timber", wood, 0, base + h, face * r * 0.652, r * 1.47, 0.041, 0.09);
        for (const s of [-1, 1]) {
          piece(
            box,
            "timber",
            wood,
            s * r * 0.142,
            base + 1.46,
            face * r * 0.68,
            r * 0.276,
            2.69,
            0.15,
          );
          piece(
            box,
            "plain",
            0xb57442,
            s * r * 0.142,
            base + 1.84,
            face * r * 0.699,
            r * 0.172,
            1.41,
            0.095,
          );
          piece(
            lantern,
            "metal",
            gold,
            s * 0.133,
            base + 1.34,
            face * r * 0.727,
            0.068,
            0.068,
            0.055,
          );
        }
      }
      piece(box, "metal", gold, 0, base, 0, r * 1.95, 0.16, r * 1.59);
      piece(box, "timber", 0x3e2721, 0, base + 3.49, 0, r * 2.1, 0.35, r * 1.68);
      piece(roof, "tile", j % 2 ? 0x223d4a : ink, 0, base + 3.3, 0, r * 1.32, 2.45, r * 1.14);
      piece(caps, "ceramic", gold, 0, base + 3.33, 0, r * 1.32, 2.45, r * 1.14);
    }
    const tip = tiers * 4.6 + 2;
    piece(round, "metal", gold, 0, tip + 0.86, 0, 0.11, 2.25, 0.11);
    for (let i = 0; i < 4; i++)
      piece(lantern, "metal", gold, 0, tip + i * 0.47, 0, 0.48 - i * 0.105, 0.29, 0.48 - i * 0.105);
  }
  // South gate and the suspended solar wheel behind the main stage.
  for (const side of [-1, 1]) {
    put(round, "plain", red, cx + 6 * side, y + 5, cz + 39, 0.62, 10, 0.62);
    for (const h of [1, 7.5, 9])
      put(round, "metal", gold, cx + 6 * side, y + h, cz + 39, 0.82, 0.4, 0.82);
    put(box, "plain", red, cx + 8 * side, y + 6, cz + 39, 1.46, 6, 0.12);
    put(box, "metal", gold, cx + 8 * side, y + 3, cz + 39, 1.54, 0.21, 0.17);
  }
  for (const h of [8, 10]) put(box, "timber", 0x792915, cx, y + h, cz + 39, 20, 0.62, 1.41);
  put(roof, "tile", ink, cx, y + 10, cz + 39, 11, 3.5, 3.8);
  put(caps, "ceramic", gold, cx, y + 10.05, cz + 39, 11, 3.5, 3.8);
  for (const r of [4.4, 5.05, 5.26]) put(ring, "glow", 0xffce72, cx, y + 8.8, cz - 23, r, r, r);
  for (let i = 0; i < 24; i++) {
    const a = (i * tau) / 24;
    put(
      box,
      "metal",
      gold,
      cx - 5.7 * sin(a),
      y + 8.8 + 5.7 * cos(a),
      cz - 23,
      0.26,
      i % 3 ? 0.7 : 1.83,
      0.25,
      0,
      a,
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) * tau) / 16,
      x = cx + 26 * sin(a),
      z = cz + 26 * cos(a);
    put(round, "metal", gold, x, y + 3.7, z, 0.075, 7.4, 0.075);
    put(lantern, "glow", 0xffcb67, x, y + 7.5, z, 0.23, 0.38, 0.23);
    put(box, "plain", i % 2 ? 0xb03b2b : 0x146477, x, y + 4.62, z, 1.62, 4.82, 0.12, a);
    for (const h of [2.3, 6.99]) put(box, "metal", gold, x, y + h, z, 1.83, 0.14, 0.19, a);
    put(ring, "glow", 0xfdd88c, x - sin(a) * 0.09, y + 5, z - cos(a) * 0.09, 0.58, 0.58, 1, a);
  }

  const orbit = new T.Group();
  orbit.position.set(cx, y, cz);
  stage.add(orbit);
  const total = 32,
    crags = loadCrags(stage, orbit, scene.userData.mineralField);
  const mist = document.createElement("canvas");
  mist.width = mist.height = 128;
  const p = mist.getContext("2d"),
    g = p.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.5, "#ffffff75");
  g.addColorStop(1, "#ffffff00");
  p.fillStyle = g;
  p.fillRect(0, 0, 128, 128);
  const cloud = new T.CanvasTexture(mist);
  const spark = stageLights(stage, cloud, soft);
  const trails = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: cloud,
      transparent: true,
      opacity: 0.18,
      side: T.DoubleSide,
      depthWrite: false,
      color: 0xd9f4ff,
    }),
    total * 8,
  );
  const dummy = new T.Object3D();
  for (let i = 0; i < total; i++) {
    const a = (i * tau) / total,
      r = 63 + 5.2 * sin(4 * a + 0.2),
      s = i % 4 === 0 ? 2.7 : 1,
      h = -11 + 5 * sin(a * 3) + 2.5 * cos(a * 5);
    for (let j = 0; j < 8; j++) {
      const q = a - j * 0.031;
      dummy.position.set(r * sin(q), h + sin(j) * s * 0.32, r * cos(q));
      dummy.rotation.set(j % 2 ? PI * 0.43 : 0.3, q, 0, "YXZ");
      dummy.scale.set(8 + s, s * (2.7 - j * 0.22), 1);
      dummy.updateMatrix();
      trails.setMatrixAt(i * 8 + j, dummy.matrix);
    }
  }
  orbit.add(trails);
  const halo = new T.Group();
  stage.add(halo);
  halo.position.set(cx, y - 16, cz);
  const veil = new T.SpriteMaterial({
    map: cloud,
    opacity: 0.12,
    depthWrite: false,
    color: 0xd9f4ff,
  });
  for (let i = 0; i < 68; i++) {
    const v = new T.Sprite(veil),
      a = (i * tau) / 68,
      r = 46 + rand() * 8;
    v.position.set(r * sin(a), rand() * 8 + 3 * sin(a * 4), r * cos(a));
    v.scale.set(22 + rand() * 19, 5 + rand() * 10, 1);
    halo.add(v);
  }
  const points = new Float32Array(720 * 3);
  for (let i = 0; i < points.length; i += 3) {
    const a = rand() * tau,
      r = rand() * 32;
    points.set([r * sin(a), rand() * 10, r * cos(a)], i);
  }
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(points, 3)),
    new T.PointsMaterial({
      color: 0xffde85,
      transparent: true,
      opacity: 0.87,
      size: 0.116,
      blending: T.AdditiveBlending,
      map: cloud,
      depthWrite: false,
    }),
  );
  stage.add(motes);
  motes.position.set(cx, y, cz);
  scene.userData.festivalUpdate = (eye, track) => {
    stage.visible = Math.hypot(eye.x - cx, eye.z - cz) < (soft ? 175 : 218);
    if (!stage.visible) return;
    marker.visible = eye.distanceTo(marker.position) > 12;
    crags();
    spark(track?.show);
    orbit.rotation.y = time.value * 0.057;
    orbit.position.y = y + sin(time.value * 0.49) * 1.2;
    halo.rotation.y = -time.value * 0.028;
    motes.rotation.y = 0.096 * time.value;
    motes.position.y = y + 0.33 * sin(time.value * 1.3);
  };
}
