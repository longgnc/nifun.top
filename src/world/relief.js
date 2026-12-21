import * as T from "three";
const { sin, cos, PI, abs, max, min } = Math;
// Sweep eight horizons on the actual terrain samples. Store the occlusion and the
// projected sun visibility on the vertices so valley folds cost no shadow passes.
export function bakeHorizon(geo, grid) {
  const n = grid.length,
    positions = geo.attributes.position.array;
  const sky = new Float32Array(n * n),
    direct = new Float32Array(n * n);
  for (const [dx, dz] of [
    [-1, 1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 0],
    [0, 1],
    [0, -1],
    [-1, 0],
  ]) {
    const stride = dx + n * dz;
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const index = x + n * z,
          h = positions[index * 3 + 1],
          diagonal = dx * dz !== 0;
        let slope = 0;
        for (let s = 1; s <= 64; s *= 2) {
          const i = x + s * dx,
            j = z + s * dz;
          if (i < 0 || j < 0 || i >= n || j >= n) break;
          const delta = positions[(index + stride * s) * 3 + 1] - h;
          if (delta <= 0) continue;
          const u = abs(grid[i] - grid[x]),
            v = abs(grid[j] - grid[z]);
          const d = diagonal ? Math.sqrt(u * u + v * v) : u + v;
          slope = max(slope, (delta - 0.22) / d);
        }
        sky[index] += slope / (1 + slope);
        if (dx === -1 && dz === 1) direct[index] = T.MathUtils.smoothstep(slope, 0.74, 1.23);
      }
  }
  const exposure = new Float32Array(n * n);
  for (let k = 0; k < exposure.length; k++)
    exposure[k] = max(0.31, 1 - 0.105 * sky[k] - 0.36 * direct[k]);
  geo.setAttribute("exposure", new T.BufferAttribute(exposure, 1));
}

// Jointed limestone with pitched strata. Each seam uses separate undercut and
// overhang rings, the last three rings roll over into a closed summit.
export function karst(seed, coarse = false) {
  const N = coarse ? 24 : 64;
  const levels = [[0, 1.28]];
  for (let j = 0; j < 9; j++) {
    const y = (j + 0.78 + 0.14 * sin(j * 4 + seed)) / 9.44;
    const r = 1.18 - 0.42 * y * y + 0.052 * cos(j * 2 + seed);
    if (!coarse) levels.push([y - 0.059, r + 0.034], [y - 0.018, r - 0.025]);
    levels.push([y, r - 0.078]);
    if (!coarse) levels.push([y + 0.011, r + 0.049]);
    levels.push([y + 0.029, r + 0.033]);
  }
  levels.push([0.973, 0.749], [0.994, 0.605], [1, 0.34]);
  const positions = [],
    indices = [],
    color = [];
  for (const [row, [t, r]] of levels.entries()) {
    for (let i = 0; i < N; i++) {
      const a = (2 * PI * i) / N,
        roll = a + 0.105 * sin(t * 5 + seed);
      const ribs =
        0.125 * sin(roll * 4 + seed) +
        0.084 * cos(roll * 9 - t * 1.41) +
        0.05 * cos(a * 15 + t * 3);
      const cut = (1 - abs(sin(roll * 6 + 0.38 * sin(roll * 4) + t))) ** 7;
      const grain = 0.021 * sin(a * 21 + row * 1.41 + seed) + 0.016 * cos(a * 28 - t * 20);
      const radius = r * (1 + ribs - 0.17 * cut + grain);
      const y =
        t -
        0.5 +
        (0.021 * sin(3 * a + t + seed) + 0.013 * cos(7 * a + 2 * t) + 0.003 * cos(a * 16 + t)) *
          min(1, (1 - t) * 13);
      positions.push(
        radius * cos(a) + 0.137 * (sin(t * 4 + seed) - sin(4 + seed)),
        y,
        radius * sin(a) + 0.132 * (cos(seed + t * 3) - cos(seed + 3)),
      );
      const occ = (1 - 0.38 * cut) * (coarse || row % 5 !== 3 ? 1 : 0.62) * (0.63 + 0.37 * t);
      color.push(occ, occ, occ);
      if (!row) continue;
      const k = i + row * N,
        l = ((i + 1) % N) + row * N;
      indices.push(k - N, k, l, k - N, l, l - N);
    }
  }
  const last = (levels.length - 1) * N;
  for (let k = 1; k < N - 1; k++) indices.push(last, last + k + 1, last + k, 0, k, k + 1);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (!coarse) geometry.userData = { range: 432, detail: 145, proxy: karst(seed, true) };
  return geometry;
}
