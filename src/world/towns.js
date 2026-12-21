import { lattice, bridgeLantern } from "./joinery.js";
import { flagstones, planks } from "./masonry.js";
import { plant } from "./understory.js";
import * as T from "three";
import {
  districts,
  ward,
  streets,
  river,
  crossings,
  deck,
  bridge,
  road,
  footprint,
} from "./atlas.js";
import { random } from "./grove.js";
const { sin, cos, abs, PI } = Math;
// One curved hip roof shared by all shops, pavilions and gatehouses.
// Curved wooden fascia and upturned ridge line, one mesh per roof LOD.
function fascia() {
  const coords = [],
    indices = [];
  for (let side = 0; side < 4; side++) {
    const a = (side * PI) / 2;
    const emit = (u, y, v) => coords.push(u * cos(a) + v * sin(a), y, v * cos(a) - u * sin(a));
    for (let j = 0; j <= 28; j++) {
      const u = j / 14 - 1,
        y = 0.08 + 0.245 * u ** 6;
      const k = coords.length / 3;
      emit(u, y - 0.089, 1.002);
      emit(u, y + 0.015, 1.002);
      emit(u * 0.88, y - 0.119, 0.88);
      if (j) indices.push(k - 3, k, k + 1, k - 3, k + 1, k - 2, k - 1, k + 2, k, k - 1, k, k - 3);
    }
    for (let j = 0; j <= 16; j++) {
      const t = j / 16,
        r = 1 - 0.86 * t,
        h = 0.078 + 0.19 * t + 0.73 * t * t + 0.245 * (1 - t) ** 3;
      const k = coords.length / 3;
      emit(r - 0.024, h, r + 0.008);
      emit(r, h + 0.071, r);
      emit(r + 0.008, h, r - 0.024);
      if (j)
        indices.push(
          k - 3,
          k,
          k + 1,
          k - 3,
          k + 1,
          k - 2,
          k - 2,
          k + 1,
          k + 2,
          k - 2,
          k + 2,
          k - 1,
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  g.userData = { range: 130 };
  return g;
}
export function tiles(subdivisions) {
  const close = subdivisions >= 24,
    rows = close ? 14 : 5;
  if (close) subdivisions = 108;
  const positions = [],
    uv = [],
    indices = [];
  for (let f = 0; f < 4; f++) {
    const a = (f * PI) / 2;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      for (let i = 0; i <= subdivisions; i++) {
        const u = (2 * i) / subdivisions - 1,
          x = u * (1 - 0.86 * t),
          z = 1 - 0.86 * t;
        const y =
          0.078 +
          0.19 * t +
          0.73 * t * t +
          0.245 * u ** 6 * (1 - t) ** 3 +
          (close ? (i % 3 === 0 ? 0.023 : 0) * (0.98 - 0.75 * t) + 0.003 * cos(i * 2.193) : 0.008);
        const k = positions.length / 3;
        positions.push(x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a));
        uv.push(i / subdivisions, t);
        if (i && j)
          indices.push(
            k - subdivisions - 2,
            k - subdivisions - 1,
            k,
            k - subdivisions - 2,
            k,
            k - 1,
          );
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
// Rounded ridge tiles, carved drip ends and swept corner ornaments share one
// indexed mesh per roof. All four faces use the same local roof coordinates.
export function eaveCaps() {
  const p = [],
    idx = [],
    colors = [];
  const section = (slice, rings, evalPoint) => {
    const base = p.length / 3;
    for (let j = 0; j < rings; j++)
      for (let i = 0; i < slice; i++) {
        const [x, y, z, c] = evalPoint(j, (2 * PI * i) / slice);
        p.push(x, y, z);
        colors.push(...c.toArray());
        if (j) {
          const k = base + j * slice + i,
            r = base + j * slice + ((i + 1) % slice);
          idx.push(k - slice, r - slice, k, r - slice, r, k);
        }
      }
  };
  const slate = new T.Color(0x344453),
    gilt = new T.Color(0xca9651),
    blue = new T.Color(0x63818a);
  for (let face = 0; face < 4; face++) {
    const a = (face * PI) / 2;
    const point = (x, y, z, c) => [x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a), c];
    for (let i = 1; i < 36; i++) {
      const u = i / 18 - 1;
      section(9, 5, (j, t) => {
        const r = [0.013, 0.016, 0.016, 0.009, 0.001][j];
        return point(
          u + r * cos(t),
          0.08 + 0.245 * u ** 6 + r * 2.04 * sin(t),
          [0.966, 0.999, 1.014, 1.018, 1.013][j],
          [slate, slate, blue, slate, i % 3 === 0 ? gilt : blue][j],
        );
      });
    }
    section(10, 31, (j, t) => {
      const k = j / 30,
        r = 0.14 + 0.86 * k + 0.082 * k ** 18;
      const rise =
        0.078 + 0.19 * (1 - k) + 0.73 * (1 - k) ** 2 + 0.245 * k ** 3 + 0.093 + 0.27 * k ** 24;
      const radius = 0.026 + 0.005 * cos(j * 3) + 0.013 * k ** 11;
      return point(
        r + radius * cos(t),
        rise + radius * 1.96 * sin(t),
        r - radius * cos(t),
        j === 30 || j === 27 || j === 3 ? gilt : slate,
      );
    });
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.userData = { range: 46 };
  return g;
}
export function buildTowns(put, box, round, height, scene, register) {
  const rng = random(9322);
  const roof = tiles(36),
    caps = eaveCaps(),
    trim = fascia(),
    fine = box.clone(),
    lamp = new T.SphereGeometry(1, 16, 11);
  roof.userData = { range: 355, detail: 49, proxy: tiles(12) };
  const bell = new T.LatheGeometry(
    [
      [0.084, -0.147],
      [0.137, -0.141],
      [0.15, -0.121],
      [0.13, -0.102],
      [0.099, -0.01],
      [0.097, 0.05],
      [0.092, 0.072],
      [0.064, 0.11],
      [0.018, 0.124],
      [0.001, 0.124],
    ].map((v) => new T.Vector2(...v)),
    16,
  );
  bell.userData = { range: 54 };
  fine.userData = { range: 84 };
  lamp.userData = { range: 145 };
  courtyard(put, fine, round);
  const lintel = lattice(1);
  const frame = box.clone();
  frame.userData = { range: 325 };
  const plaster = [0xfaf0cd, 0xe6b987, 0xdfede5, 0xe8a087, 0xcb5232, 0xc34327];
  const glaze = [0x344761, 0x495469, 0x245866, 0x773c35, 0x32405b, 0x335d66];
  const signs = [
    "春山茶社",
    "云间客栈",
    "青瓷坊",
    "听雨楼",
    "南风酒肆",
    "灯影堂",
    "桂花酿",
    "松风书铺",
  ];
  const atlas = document.createElement("canvas");
  atlas.width = 768;
  atlas.height = 192 * signs.length;
  const pen = atlas.getContext("2d");
  signs.forEach((title, i) => {
    pen.fillStyle = ["#293839", "#662d20", "#214858", "#502b22"][i % 4];
    pen.fillRect(0, i * 192, 768, 192);
    pen.strokeStyle = "#deb57b";
    pen.lineWidth = 7;
    pen.strokeRect(15, i * 192 + 16, 738, 160);
    pen.fillStyle = "#ffe1a1";
    pen.font = 'bold 112px KaiTi,STKaiti,"Noto Serif SC",serif';
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(title, 384, i * 192 + 99);
  });
  const map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const boards = [],
    tex = [];
  for (const [id, [x, z, a, type]] of ward.entries()) {
    const base = height(x, z),
      temple = type >= 4;
    const levels = [1, 2, 1, 2, 5, 3][type];
    const wood = temple ? 0xaa321e : 0x643723,
      dark = 0x45271f,
      brass = 0xe9ab49;
    const part = function (g, m, c, u, y, v, w, h, d, angle = 0) {
      put(
        g,
        m,
        c,
        x + u * cos(a) + v * sin(a),
        base + y,
        z + v * cos(a) - u * sin(a),
        w,
        h,
        d,
        a,
        angle,
      );
    };
    const W = type === 5 ? 9.4 : 3.6 + rng() * 0.6;
    const D = type === 5 ? 6.1 : 3.55;
    part(frame, "threshold", 0x998977, 0, -0.065, D + 1.62, 2 * W + 1.18, 0.17, 3.44);
    part(frame, "stone", 0x9f9a85, 0, -0.74, 0, W * 2 + 0.9, 2.25, D * 2 + 0.7);
    for (let n = 0; n < 3; n++)
      part(box, "stone", 0xe1d4bc, 0, 0.06 + n * 0.123, D + 1.25 - n * 0.36, W, 0.126, 0.4);
    for (let i = 0; i < levels; i++) {
      const w = W * (1 - i * 0.094),
        d = D * (1 - i * 0.085),
        y = i * (type === 5 ? 5 : 3.94) + 0.33,
        h = type === 5 ? 5 : 3.94;
      part(
        frame,
        "facade",
        plaster[type],
        0,
        y + h * 0.47,
        0,
        w * 2 - 0.014,
        h * 0.94,
        d * 2 - 0.014,
      );
      if (!i) {
        for (const sign of [-1, 1]) {
          for (let ix = -4; ix <= 4; ix++) {
            const cx = ix * w * 0.209;
            part(fine, "wood", dark, cx, y + 0.568, sign * (d + 0.081), w * 0.203, 0.425, 0.132);
            part(fine, "wood", wood, cx, y + 0.569, sign * (d + 0.159), w * 0.179, 0.324, 0.043);
            part(
              fine,
              "metal",
              brass,
              cx,
              y + 0.56,
              sign * (d + 0.202),
              0.054,
              0.054,
              0.035,
              PI / 4,
            );
          }
          for (let iz = -3; iz <= 3; iz++) {
            const cz = iz * d * 0.259;
            part(fine, "wood", dark, sign * (w + 0.075), y + 0.6, cz, 0.134, 0.54, d * 0.252);
            part(fine, "wood", wood, sign * (w + 0.145), y + 0.598, cz, 0.052, 0.385, d * 0.225);
          }
        }
      }
      part(box, "wood", wood, 0, y + 0.17, 0, w * 2 + 0.92, 0.32, d * 2 + 0.86);
      part(box, "wood", dark, 0, y + 0.344, 0, w * 2 + 0.795, 0.067, d * 2 + 0.765);
      for (let side of [-1, 1]) {
        part(box, "wood", wood, side * (w - 0.06), y + h * 0.5, 0, 0.21, h, 2 * d + 0.3);
        part(box, "screen", 0xd2995c, side * (w + 0.06), y + h * 0.49, 0, 0.12, h * 0.45, d * 1.72);
        for (let b = -3; b <= 3; b++)
          part(
            fine,
            "wood",
            dark,
            side * (w + 0.14),
            y + h * 0.5,
            (b * d) / 3.6,
            0.1,
            h * 0.48,
            0.092,
          );
        for (let b of [-1, 1])
          part(
            box,
            "wood",
            wood,
            side * (w + 0.16),
            y + h * (0.49 + b * 0.235),
            0,
            0.12,
            0.17,
            d * 1.82,
          );
        part(box, "wood", wood, 0, y + h * 0.87, side * d, w * 2 + 0.65, 0.29, 0.31);
        part(
          box,
          "screen",
          i === 0 ? 0xd39858 : 0xf5bf76,
          0,
          y + h * 0.46,
          side * (d + 0.025),
          w * 1.76,
          h * 0.5,
          0.07,
        );
        for (let j = -4; j <= 4; j++) {
          part(
            box,
            "wood",
            wood,
            w * j * 0.225,
            y + h * 0.46,
            side * (d + 0.12),
            0.117,
            h * 0.54,
            0.135,
          );
          part(
            fine,
            "wood",
            dark,
            w * (j * 0.225 + 0.103),
            y + h * 0.46,
            side * (d + 0.115),
            0.046,
            h * 0.52,
            0.123,
          );
        }
        for (let k of [0.21, 0.58, 0.71])
          part(box, "wood", dark, 0, y + h * k, side * (d + 0.13), w * 1.88, 0.104, 0.16);
        for (let k of [-1, 1]) {
          part(
            round,
            "plain",
            wood,
            k * (w - 0.1),
            y + h * 0.5,
            side * (d + 0.34),
            0.178,
            h,
            0.178,
          );
          part(
            fine,
            "plain",
            brass,
            k * (w - 0.1),
            y + h * 0.82,
            side * (d + 0.34),
            0.39,
            0.22,
            0.56,
          );
        }
        for (let j = -2; j <= 2; j++) {
          part(
            lintel,
            "ceramic",
            0xffffff,
            j * w * 0.355,
            y + h * 0.772,
            side * (d + 0.157),
            w * 0.351,
            h * 0.307,
            1,
          );
        }
        if (i || temple) {
          part(box, "wood", wood, 0, y + 0.96, side * (d + 0.52), 2 * w + 0.54, 0.13, 0.12);
          for (let j = -5; j <= 5; j++)
            part(fine, "wood", wood, j * w * 0.195, y + 0.62, side * (d + 0.52), 0.08, 0.72, 0.08);
        }
      }
      part(frame, "wood", dark, 0, y + h - 0.51, 0, w * 2 + 1.88, 0.24, d * 2 + 1.8);
      part(box, "plain", brass, 0, y + h - 0.36, 0, w * 2 + 2.01, 0.081, d * 2 + 2);
      const peak = (temple ? 3.6 : 2.32) * (1 - i * 0.08);
      part(roof, "tile", glaze[type], 0, y + h - 0.58, 0, w + 1.46, peak, d + 1.41);
      part(caps, "ceramic", 0xffffff, 0, y + h - 0.58, 0, w + 1.46, peak, d + 1.41);
      part(trim, "rim", 0x60391f, 0, y + h - 0.58, 0, w + 1.46, peak, d + 1.41);
      for (const b of [-1, 1]) {
        for (const side of [-1, 1]) {
          for (let n = 0; n < 3; n++) {
            part(
              fine,
              "wood",
              n === 1 ? wood : dark,
              b * (w - 0.115),
              y + h - 0.99 + n * 0.165,
              side * (d + 0.39 + n * 0.14),
              0.53 + n * 0.275,
              0.125,
              0.64 + n * 0.245,
            );
          }
          const hook = y + h - 0.58 + peak * 0.285;
          const bx = b * (w + 1.39),
            bz = side * (d + 1.36);
          part(fine, "plain", dark, bx, hook - 0.225, bz, 0.026, 0.48, 0.026);
          part(bell, "metal", brass, bx, hook - 0.53, bz, 1, 1, 1);
          part(fine, "metal", brass, bx, hook - 0.721, bz, 0.036, 0.29, 0.036);
          for (const sign of [-1, 1])
            part(
              fine,
              "plain",
              0xbc3721,
              bx + 0.024 * sign,
              hook - 0.974,
              bz,
              0.042,
              0.33,
              0.025,
              sign * 0.083,
            );
          for (const offset of [-1, 1]) {
            part(
              fine,
              "wood",
              wood,
              b * (w - 0.1) + offset * 0.384,
              y + h - 1.033,
              side * (d + 0.36),
              0.89,
              0.124,
              0.206,
              offset * 0.64,
            );
            part(
              fine,
              "plain",
              brass,
              b * (w - 0.1) + offset * 0.627,
              y + h - 0.79,
              side * (d + 0.482),
              0.13,
              0.097,
              0.055,
            );
          }
        }
        for (let beam = -6; beam <= 6; beam++) {
          const x = (beam * (w + 0.56)) / 6;
          part(fine, "wood", wood, x, y + h - 0.61, b * (d + 0.58), 0.106, 0.16, 1.34);
          part(fine, "plain", 0xe3b975, x, y + h - 0.61, b * (d + 1.262), 0.094, 0.137, 0.03);
        }
      }
      if (i === 0 && !temple) {
        for (const sign of [-1, 1]) {
          part(fine, "wood", dark, sign * 1.16, 1.65, D + 0.306, 0.13, 2.73, 0.15);
          part(fine, "plain", brass, sign * 1.16, 0.545, D + 0.31, 0.19, 0.16, 0.2);
          for (let t = 0; t < 6; t++)
            part(
              fine,
              "wood",
              0x965532,
              sign * (0.13 + t * 0.166),
              1.69,
              D + 0.316,
              0.065,
              2.43,
              0.034,
            );
        }
        part(fine, "wood", 0x33211b, 0, 3.37, D + 0.478, 3.075, 0.85, 0.17);
        for (let k of [-1, 1])
          part(fine, "plain", brass, 0, 3.37 + k * 0.406, D + 0.569, 3.13, 0.045, 0.05);
      }
      if (i === levels - 1) {
        part(box, "plain", glaze[type], 0, y + h + peak - 0.56, 0, w * 0.39, 0.34, d * 0.38);
        if (temple) {
          for (let k = 0; k < 6; k++)
            part(
              round,
              "plain",
              brass,
              0,
              y + h + peak - 0.3 + k * 0.39,
              0,
              0.59 - 0.077 * k,
              0.18,
              0.59 - 0.077 * k,
            );
          part(round, "plain", brass, 0, y + h + peak + 0.74, 0, 0.098, 3.51, 0.098);
        }
      }
    }
    part(box, "wood", dark, 0, 1.72, D + 0.22, 2.11, 2.63, 0.18);
    for (const k of [-1, 1]) {
      part(fine, "plain", brass, 0.16 * k, 1.6, D + 0.34, 0.098, 0.28, 0.095);
      for (let j = 0; j < 2; j++) {
        const u = k * (W - 0.44 - j * 0.8);
        part(lamp, "lantern", j ? 0xffc466 : 0xe54521, u, 2.69, D + 0.88, 0.314, 0.45, 0.314);
        for (const t of [-1, 1])
          part(fine, "plain", dark, u, 2.69 + t * 0.433, D + 0.88, 0.256, 0.099, 0.256);
        part(fine, "plain", brass, u, 2.06, D + 0.88, 0.041, 0.42, 0.045);
      }
    }
    if (type === 5) {
      const jade = 0x2b5656;
      part(box, "wood", dark, 0, 2.43, D + 0.36, 6.9, 4.17, 0.35);
      for (let n = -2; n <= 2; n++) {
        part(box, "plain", wood, n * 1.28, 2.37, D + 0.59, 1.195, 3.82, 0.17);
        for (let k = 0; k < 4; k++)
          for (let l = -1; l <= 1; l++)
            part(
              lamp,
              "plain",
              brass,
              n * 1.28 + l * 0.31,
              1.21 + k * 0.548,
              D + 0.696,
              0.048,
              0.048,
              0.036,
            );
        part(fine, "plain", brass, n * 1.28, 3.56, D + 0.683, 1.13, 0.05, 0.085);
      }
      part(box, "wood", jade, 0, 4.49, D + 0.47, 9.48, 0.38, 0.96);
      for (const side of [-1, 1]) {
        for (const q of [3.8, 7.21]) {
          part(round, "plain", 0xbc3827, side * q, 2.42, D + 1.04, 0.255, 4.81, 0.255);
          for (const y of [0.67, 4.19])
            part(round, "plain", brass, side * q, y, D + 1.04, 0.313, 0.108, 0.313);
          part(round, "stone", 0xc8bc9d, side * q, 0.42, D + 1.04, 0.428, 0.46, 0.428);
          for (const y of [4.45, 4.66])
            part(fine, "plain", jade, side * q, y, D + 1.07, 1.44, 0.15, 0.98);
        }
        for (const j of [0, 1, 2, 3]) {
          const u = side * (3.4 + 1.21 * j);
          part(fine, "stone", 0xdbcdb3, u, 0.827, D + 1.98, 0.24, 1.39, 0.24);
          part(lamp, "stone", 0xe1d5bd, u, 1.586, D + 1.98, 0.21, 0.215, 0.21);
        }
        for (const y of [0.44, 1.32])
          part(box, "stone", 0xdac9ab, side * 5.2, y, D + 1.98, 3.92, 0.164, 0.22);
      }
    }
    if (!temple) {
      const idx = (id + type) % signs.length;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        boards.push(
          x + (u - 0.5) * 2.81 * cos(a) + (D + 0.58) * sin(a),
          3.02 + 0.7 * v + base,
          z + (D + 0.58) * cos(a) - (u - 0.5) * 2.81 * sin(a),
        );
        tex.push(u, 1 - (idx + 1 - v) / signs.length);
      }
      if (type === 0 || type === 2)
        for (let j = -3; j <= 3; j++) {
          part(
            fine,
            "plain",
            type === 2 ? 0x277786 : 0x9b3e31,
            j * 0.38,
            2.638,
            D + 0.53,
            0.36,
            0.57,
            0.054,
          );
          part(fine, "plain", 0xf1d9a7, j * 0.38, 2.43, D + 0.57, 0.36, 0.041, 0.034);
        }
    }
  }
  const signGeometry = new T.BufferGeometry();
  signGeometry.setAttribute("position", new T.Float32BufferAttribute(boards, 3));
  signGeometry.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  const signMesh = new T.Mesh(signGeometry, new T.MeshBasicMaterial({ map }));
  signMesh.layers.set(1);
  scene.add(signMesh);
  // Arched timber bridges with stepped balustrades.
  const board = planks(),
    parapet = lattice(0),
    beacon = bridgeLantern(put, round, fine);
  for (const z of crossings) {
    const center = river(z);
    for (let i = -32; i <= 32; i++) {
      const x = center + i * 0.5,
        y = deck(x, z),
        a = Math.atan(deck(x + 0.5, z) - deck(x - 0.5, z));
      put(board, "timber", 0x99684c, x, y - 0.21, z, 0.509, 0.42, 5.1, 0, a);
      for (const side of [-1, 1]) {
        const terrace = side === 1 && abs(i) <= 6;
        const edge = terrace ? 7.44 : side * 2.44;
        if (terrace) {
          put(board, "timber", 0x99684c, x, y - 0.21, z + 5.05, 0.509, 0.42, 5.01, 0, a);
          if (abs(i) === 6) {
            for (const h of [-0.42, 0.48, 0.96])
              put(box, "wood", 0xa43421, x, y + h, z + 4.94, 0.165, 0.155, 5.13);
            put(box, "wood", 0xa9311e, x, y + 0.32, z + 2.44, 0.182, 1.71, 0.182);
            put(round, "wood", 0x613d2a, x, y - 3, z + 6.96, 0.35, 5.8, 0.35);
          }
        }
        for (const h of [-0.42, 0.48, 0.96])
          put(box, "wood", 0xa43421, x, y + h, z + edge, 0.54, 0.155, 0.165, 0, a);
        if (i % 3 === 0) {
          put(box, "wood", 0xa9311e, x, y + 0.32, z + edge, 0.182, 1.71, 0.182);
          for (const [dy, r, h, c] of [
            [0.05, 0.186, 0.174, 0x473132],
            [0.205, 0.158, 0.057, 0xc68d3c],
            [0.872, 0.153, 0.06, 0xca9046],
            [1.091, 0.197, 0.097, 0x442d24],
            [1.176, 0.151, 0.084, 0xd39f48],
            [1.36, 0.066, 0.12, 0xe3ac57],
          ])
            put(round, "metal", c, x, y + dy, z + edge, r, h, r);
          put(lamp, "metal", 0xe9b459, x, y + 1.262, z + edge, 0.119, 0.11, 0.119);
          for (let k = 0; k < 8; k++) {
            const theta = (k * PI) / 4;
            put(
              bell,
              "metal",
              0xcb8b37,
              x + 0.105 * cos(theta),
              y + 1.243,
              z + edge + 0.105 * sin(theta),
              0.215,
              0.55,
              0.215,
              -theta,
              0.42,
            );
          }
          for (const sign of [-1, 1])
            put(
              fine,
              "metal",
              0xffdb8c,
              x,
              y + 0.658,
              z + edge + 0.095 * sign,
              0.096,
              0.096,
              0.019,
              0,
              PI / 4,
            );
        }
        if (i % 3 === 0 && Math.abs(i) <= 30) {
          if (Math.abs(i) === 6 || Math.abs(i) === 18 || Math.abs(i) === 30)
            beacon(x, y + 1.363, z + edge);
          if (i < 30 && !(side === 1 && (i === -9 || i === 6))) {
            const mid = x + 0.75;
            const rise = deck(x + 1.5, z) - y;
            put(
              parapet,
              "ceramic",
              0xffffff,
              mid,
              y + 0.713 + rise * 0.5,
              z + edge,
              Math.hypot(1.5, rise) - 0.141,
              0.97,
              1,
              0,
              Math.atan2(rise, 1.5),
            );
          }
        }
        for (const h of [0.236, 0.362])
          put(fine, "wood", 0x8f3222, x, y + h, z + edge, 0.53, 0.052, 0.08, 0, a);
        for (const sign of [-1, 1])
          put(
            fine,
            "metal",
            0xbd8834,
            x + sign * 0.111,
            y + 0.296,
            z + edge,
            0.045,
            0.118,
            0.069,
            0,
            sign * 0.51,
          );
        put(fine, "metal", 0xcb965b, x, y + 1.042, z + edge, 0.525, 0.058, 0.191, 0, a);
        if (i % 15 === 0 && i !== 0)
          put(round, "wood", 0x613d2a, x, y - 3, z + side * 1.98, 0.36, 5.8, 0.36);
      }
    }
  }
  // Stalls, silk lantern strings and planters share the small-detail batches.
  const basket = new T.CylinderGeometry(1, 0.71, 1, 16);
  const bloom = plant(2),
    leaves = plant(0);
  bloom.userData = { range: 54, detail: 15, proxy: plant(2, true), reflect: false };
  leaves.userData = { range: 51, detail: 12, proxy: plant(0, true), reflect: false };
  basket.userData = { range: 89 };
  const foliage = new T.SphereGeometry(1, 12, 9);
  foliage.userData = { range: 59, detail: 19, proxy: new T.IcosahedronGeometry(1, 1) };
  const colors = [0x992a20, 0xe8a84d, 0x238487, 0xb2494e];
  for (const [n, [x, z, y]] of districts.slice(0, 4).entries()) {
    for (let j = -2; j <= 2; j++) {
      const a = x + 22 * j;
      for (const side of [-1, 1]) {
        register(a, z + 5 * side, 0.42);
        put(round, "wood", 0x7a4129, a, y + 2.88, z + 5 * side, 0.091, 5.92, 0.091);
        put(round, "plain", 0xc9964d, a, y + 5.97, z + 5 * side, 0.17, 0.25, 0.17);
      }
      for (let i = -7; i <= 7; i++) {
        const b = i * 0.647,
          high = y + 4.41 + 0.056 * b * b;
        put(
          fine,
          "wood",
          0x3a2b27,
          a,
          high,
          z + b,
          0.69,
          0.034,
          0.034,
          -PI / 2,
          Math.atan(0.112 * b),
        );
        if (n === 0 || n === 3) {
          const h = i % 2 ? 0.285 : 0.36;
          put(
            lamp,
            "lantern",
            i % 3 ? 0xed4d24 : 0xffbd56,
            a,
            high - 0.39,
            z + b,
            h * 0.75,
            h,
            h * 0.75,
          );
          for (const t of [-1, 1])
            put(fine, "plain", 0x603026, a, high - 0.39 + t * h, z + b, 0.16, 0.055, 0.16);
          put(fine, "metal", 0xf1b349, a, high - 0.441 - h, z + b, 0.056, 0.112, 0.056);
          put(fine, "wood", 0x5c3025, a, high - 0.052, z + b, 0.036, 0.166, 0.036);
          for (let k = -1; k <= 1; k++)
            put(
              fine,
              "plain",
              k ? 0xa82f16 : 0xfac66e,
              a,
              high - 0.591 - h,
              z + b + k * 0.028,
              0.026,
              0.224 + 0.054 * cos(PI * k),
              0.026,
            );
        } else {
          put(
            fine,
            "plain",
            colors[(i + n + 9) % 4],
            a,
            high - 0.48,
            z + b,
            0.53,
            0.89,
            0.037,
            -PI / 2,
            0.05 * sin(i),
          );
          put(
            fine,
            "plain",
            0xffe2aa,
            a,
            high - 0.66,
            z + b,
            0.54,
            0.072,
            0.045,
            -PI / 2,
            0.05 * sin(i),
          );
        }
      }
    }
    for (let i = -5; i <= 5; i++)
      for (const side of [-1, 1]) {
        if (i === 0 || abs(i) === 3) continue;
        const a = x + i * 9.1,
          b = z + 4.12 * side;
        if ((i + n + side) % 3 === 0) {
          for (let k = -2; k <= 2; k++) register(a + k * 0.71, b, 0.9);
          put(box, "wood", 0x994e2b, a, y + 0.59, b, 3.54, 0.17, 1.1);
          for (const k of [-1, 1]) {
            put(box, "wood", 0x71432a, a + k * 1.45, y + 1.24, b, 0.116, 2.45, 0.14);
            put(fine, "wood", 0xa95b25, a, y + 0.9, b + k * 0.5, 3.53, 0.4, 0.105);
          }
          for (let j = -4; j <= 4; j++)
            put(
              fine,
              "plain",
              j % 2 ? colors[n] : 0xffe2ad,
              a + j * 0.416,
              y + 2.39,
              b,
              0.42,
              0.12,
              1.81,
            );
          for (const bside of [-1, 1]) {
            for (const k of [-1, 1]) {
              put(
                fine,
                "wood",
                0x683a26,
                a + k * 1.51,
                y + 0.37,
                b + bside * 0.42,
                0.091,
                0.72,
                0.084,
              );
              put(
                fine,
                "plain",
                0xb67e43,
                a + k * 1.51,
                y + 0.16,
                b + bside * 0.42,
                0.114,
                0.108,
                0.126,
              );
            }
            put(fine, "wood", 0x774125, a, y + 0.29, b + bside * 0.405, 3.14, 0.105, 0.093);
            for (let t = -6; t <= 6; t++)
              put(
                fine,
                "plain",
                0xc99658,
                a + 0.26 * t,
                y + 0.92,
                b + bside * 0.56,
                0.034,
                0.317,
                0.034,
              );
          }
          for (let j = -4; j <= 4; j++) {
            put(
              fine,
              "plain",
              j % 2 ? colors[n] : 0xffe2ad,
              a + j * 0.416,
              y + 2.24,
              b - 0.87 * side,
              0.421,
              0.29,
              0.064,
            );
            put(fine, "wood", 0x733d26, a + j * 0.416, y + 2.29, b, 0.038, 0.09, 1.88);
          }
          for (let j = 0; j < 36; j++)
            put(
              foliage,
              "plain",
              j % 2 ? 0xe95621 : 0xffb128,
              a + 3 * rng() - 1.5,
              y + 0.87 + rng() * 0.26,
              b + 0.58 * rng() - 0.29,
              0.139,
              0.128,
              0.139,
            );
        } else {
          for (let j = -1; j <= 1; j++) {
            const u = a + j * 0.82;
            register(u, b, 0.68);
            put(basket, "plain", 0x935039, u, y + 0.295, b, 0.382, 0.61, 0.382);
            put(basket, "plain", 0xae6449, u, y + 0.58, b, 0.402, 0.078, 0.402);
            put(basket, "plain", 0x442c1f, u, y + 0.613, b, 0.353, 0.018, 0.353);
            put(leaves, "petals", 0xfffada, u, y + 0.59, b, 1.12, 0.75, 1.12, j * 1.2 + n);
            put(
              bloom,
              "petals",
              [0xffcd80, 0xffabb9, 0xfffbee][(j + n + 1) % 3],
              u,
              y + 0.6,
              b,
              1.34,
              1.52 + rng() * 0.34,
              1.34,
              j * 1.8 + n,
            );
          }
        }
      }
  }
  const slabs = flagstones(),
    kerb = box.clone(),
    grate = box.clone();
  kerb.userData = { range: 87 };
  grate.userData = { range: 40 };

  const socket = new T.LatheGeometry(
    [
      [0.244, 0],
      [0.244, 0.083],
      [0.211, 0.121],
      [0.194, 0.21],
      [0.165, 0.24],
      [0.133, 0.348],
      [0.163, 0.374],
      [0.16, 0.41],
      [0.105, 0.47],
      [0.093, 0.76],
      [0.128, 0.782],
      [0.118, 0.824],
      [0.045, 0.84],
    ].map((v) => new T.Vector2(...v)),
    12,
  );
  const shade = new T.LatheGeometry(
    [
      [0.01, 0],
      [0.39, 0.068],
      [0.475, 0.092],
      [0.42, 0.118],
      [0.266, 0.173],
      [0.163, 0.26],
      [0.108, 0.317],
      [0.057, 0.328],
      [0.064, 0.39],
      [0.008, 0.48],
    ].map((v) => new T.Vector2(...v)),
    8,
  );
  socket.userData = { range: 46 };
  shade.userData = { range: 93 };
  for (const [x, z, u, v] of streets) {
    const length = u - x + (v - z),
      n = Math.ceil(length / 1.6),
      east = u > x;
    for (let i = 0; i < n; i++) {
      const p = x + ((i + 0.5) * (u - x)) / n,
        q = z + ((i + 0.5) * (v - z)) / n;
      if (bridge(p, q) || height(p, q) < -14.3 || (Math.abs(p) < 17 && Math.abs(q) < 17)) continue;
      const y = height(p, q),
        slope = east
          ? height(p + 0.8, q) - height(p - 0.8, q)
          : height(p, q + 0.8) - height(p, q - 0.8);
      if (abs(slope) > 1.55) continue;
      const a = east ? 0 : -PI / 2;
      const gap = length / n,
        angle = Math.atan(slope / 1.6);
      const span = gap / Math.cos(angle);
      const crossing = streets.some(([sx, sz, ex, ez]) =>
        east
          ? ez > sz && abs(p - sx) < 3.1 && q >= sz - 1 && q <= ez + 1
          : ex > sx && abs(q - sz) < 3.1 && p >= sx - 1 && p <= ex + 1,
      );
      const offset = 0.21 * sin(angle);
      put(
        slabs,
        "paving",
        0xffffff,
        p + offset * cos(a),
        y - 0.21 * cos(angle) + 0.046 + (east ? 0.002 : 0),
        q - offset * sin(a),
        span + 0.002,
        0.42,
        4.59,
        a,
        angle,
      );
      if (!crossing && abs(slope) < 0.8)
        for (const side of [-1, 1]) {
          const strip = (g, m, c, d, h, w, b, l = gap, shift = 0) => {
            const along = shift - h * sin(angle);
            put(
              g,
              m,
              c,
              p + side * d * sin(a) + along * cos(a),
              y + h * cos(angle) + shift * Math.tan(angle),
              q + side * d * cos(a) - along * sin(a),
              l / Math.cos(angle),
              b,
              w,
              a,
              angle,
            );
          };
          strip(kerb, "stone", 0x56594f, 2.415, -0.054, 0.29, 0.142);
          strip(kerb, "stone", 0xb4a991, 2.65, -0.029, 0.23, 0.32, gap - 0.016);
          strip(kerb, "stone", 0xd2c7ae, 2.21, -0.043, 0.17, 0.225, gap - 0.01);
          for (let j = 0; j < 3; j++)
            strip(grate, "stone", 0x9c9685, 2.414, 0.035, 0.241, 0.039, 0.065, ((j - 1) * gap) / 3);
          if (i % 3 === 1)
            for (let j = -3; j <= 3; j++)
              strip(grate, "plain", 0x39352d, 2.415, 0.055, 0.244, 0.044, 0.032, 0.055 * j);
        }
      if (!crossing && i % 8 === 3)
        for (const b of [-1, 1]) {
          const px = p + b * sin(a) * 2.88,
            pz = q + b * cos(a) * 2.88,
            py = height(px, pz);
          if (road(px, pz) < 2.7 || footprint(px, pz, 0.65)) continue;
          register(px, pz, 0.54);
          put(round, "wood", 0x6b412b, px, py + 1.44, pz, 0.087, 3.08, 0.087);
          put(lamp, "lantern", 0xff9242, px, py + 2.75, pz, 0.315, 0.46, 0.315);
          for (const h of [-0.4, -0.23, 0, 0.23, 0.4])
            put(
              round,
              "wood",
              0x8e3825,
              px,
              py + 2.75 + h,
              pz,
              Math.sqrt(0.47 ** 2 - h * h) * 0.692,
              0.02,
              Math.sqrt(0.47 ** 2 - h * h) * 0.692,
            );
          put(round, "plain", 0x51231a, px, py + 2.25, pz, 0.21, 0.12, 0.21);
          put(shade, "metal", 0x344755, px, py + 3.158, pz, 1, 1, 1);
          put(socket, "stone", 0x675b52, px, py - 0.032, pz, 1, 1, 1);
          for (const [h, r] of [
            [0.36, 0.169],
            [0.774, 0.135],
            [2.103, 0.114],
            [2.211, 0.217],
            [3.224, 0.409],
          ])
            put(round, "metal", 0xba7e35, px, py + h, pz, r, 0.036, r);
        }
    }
  }
  // Fishing junks with battened sails and offset cabins in the sheltered bay.
  for (const [x, z] of [
    [-14, 223],
    [-52, 206],
    [-64, 242],
    [-33, 253],
    [-75, 224],
  ]) {
    put(box, "wood", 0x653e29, x, -14.31, z, 3.5, 1, 10.8);
    put(box, "wood", 0xc59458, x, -13.79, z, 3.6, 0.12, 11.1);
    put(box, "wood", 0x8a5334, x, -13.07, z + 3, 3.08, 1.42, 3.82);
    put(roof, "plain", 0x264d56, x, -12.67, z + 3, 1.89, 1, 2.31);
    put(round, "wood", 0x754438, x, -8.19, z - 1, 0.14, 11.3, 0.14);
    for (let j = 0; j < 8; j++) {
      const w = 5.8 - j * 0.32;
      put(
        box,
        "plain",
        x === -14 ? 0xffefd5 : 0xcd6845,
        x + 0.24,
        -11.1 + j,
        z - 1,
        w,
        1,
        0.06,
        0.64,
      );
      put(box, "wood", 0x704233, x + 0.24, -11.61 + j, z - 1, w + 0.23, 0.082, 0.12, 0.64);
    }
  }
}
// Bracketed stone lamps and pennants along the two temple approaches.
function courtyard(put, fine, round) {
  const lantern = new T.LatheGeometry(
    [
      [0.4, 0],
      [0.45, 0.045],
      [0.45, 0.13],
      [0.34, 0.19],
      [0.32, 0.28],
      [0.21, 0.33],
      [0.18, 0.45],
      [0.143, 1.12],
      [0.19, 1.18],
      [0.22, 1.26],
      [0.33, 1.31],
      [0.37, 1.42],
      [0.29, 1.49],
      [0.24, 1.52],
      [0.001, 1.52],
    ].map((q) => new T.Vector2(...q)),
    12,
  );
  const crown = new T.LatheGeometry(
    [
      [0.001, 0],
      [0.51, 0.013],
      [0.54, 0.047],
      [0.51, 0.082],
      [0.37, 0.117],
      [0.222, 0.225],
      [0.167, 0.308],
      [0.085, 0.34],
      [0.131, 0.46],
      [0.074, 0.551],
      [0.004, 0.621],
    ].map((q) => new T.Vector2(...q)),
    8,
  );
  const cloth = new T.PlaneGeometry(0.76, 2.62, 8, 28);
  for (const geo of [crown, lantern, cloth]) geo.userData = { range: 82 };
  const glass = new T.CylinderGeometry(0.243, 0.243, 0.47, 8);
  glass.userData = { range: 68 };
  for (const [cx, cz, y] of districts.slice(5)) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const x = cx + side * 3.49,
          z = cz + 1.61 + i * 8.03;
        put(lantern, "stone", 0xb2ab96, x, y, z, 1, 1, 1);
        put(crown, "stone", 0x71807d, x, y + 1.981, z, 1, 1, 1);
        put(glass, "screen", 0xffd490, x, y + 1.748, z, 1, 1, 1);
        for (let k = 0; k < 8; k++) {
          const theta = (k * PI) / 4;
          put(
            fine,
            "wood",
            0x4d3727,
            x + 0.245 * sin(theta),
            y + 1.745,
            z + 0.245 * cos(theta),
            0.04,
            0.502,
            0.04,
            theta,
          );
        }
        if (i > 2) continue;
        const pole = cx + side * 4.85;
        put(round, "wood", 0x703424, pole, y + 2.39, z + 0.2, 0.066, 4.86, 0.066);
        put(round, "metal", 0xc79347, pole, y + 4.91, z + 0.2, 0.09, 0.25, 0.09);
        put(fine, "metal", 0xbf8b40, pole - 0.51 * side, y + 4.64, z + 0.2, 1.24, 0.066, 0.061);
        put(
          cloth,
          "silk",
          cx > 0 ? 0xb22e17 : 0x176673,
          pole - 0.566 * side,
          y + 3.28,
          z + 0.2,
          1,
          1,
          1,
        );
      }
    }
  }
}
