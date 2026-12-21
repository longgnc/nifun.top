import { extent } from "./atlas.js";
import { seam } from "./pass.js";

export const north = -seam - 684;
export const length = extent - north;
const middle = (extent + north) / 2;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

// On wide screens the long valley runs left to right. Distances and headings
// use the same projection for drawing, hit testing and gesture anchors.
export function mapView() {
  const view = { x: 0, z: middle, zoom: 1, width: 0, height: 0, wide: false, follow: "" };
  function resize(w, h) {
    view.width = w;
    view.height = h;
    view.wide = w > h;
    view.base = Math.min(
      (view.wide ? h : w) / (2 * extent + 24),
      (view.wide ? w : h) / (length + 24),
    );
  }
  function bound() {
    view.x = clamp(view.x, -extent, extent);
    view.z = clamp(view.z, north, extent);
  }
  function project(x, z) {
    const s = view.base * view.zoom;
    const u = (x - view.x) * s,
      v = (z - view.z) * s;
    return [view.width / 2 + (view.wide ? v : u), view.height / 2 + (view.wide ? -u : v)];
  }
  function pan(dx, dy) {
    view.follow = "";
    const s = view.base * view.zoom;
    view.x -= (view.wide ? -dy : dx) / s;
    view.z -= (view.wide ? dx : dy) / s;
    bound();
  }
  function zoom(factor, x = view.width / 2, y = view.height / 2) {
    const old = view.zoom;
    view.zoom = clamp(old * factor, 1, 64);
    const ratio = view.zoom / old;
    if (view.zoom === 1) reset();
    else if (x !== view.width / 2 || y !== view.height / 2)
      pan((x - view.width / 2) * (1 - ratio), (y - view.height / 2) * (1 - ratio));
  }
  function reset() {
    view.x = 0;
    view.z = middle;
    view.zoom = 1;
    view.follow = "";
  }
  function locate(id) {
    view.follow = id;
    view.zoom = Math.max(view.zoom, 8);
  }
  function track(players) {
    if (!view.follow) return;
    const p = players.find((p) => p.id === view.follow);
    if (!p) {
      view.follow = "";
      return;
    }
    if (p.pose) {
      view.x = p.pose.x;
      view.z = p.pose.z;
    }
  }
  return { view, project, resize, zoom, pan, reset, locate, track };
}

export function labels(markers, w, h) {
  const placed = [],
    small = w < 620 || h < 480,
    boxW = small ? 136 : 156,
    boxH = small ? 46 : 52;
  const minY = small ? 52 : 68,
    maxY = h - boxH - (small ? 55 : 70);
  for (const { p, u, v } of markers) {
    let best,
      score = Infinity;
    const width = Math.min(boxW, w - 20);
    for (let i = 0; i <= Math.ceil(h / (boxH + 5)); i++) {
      for (const side of [1, -1]) {
        const x = clamp(side === 1 ? u + 23 : u - 23 - width, 8, w - width - 8);
        for (const sign of [1, -1]) {
          const y = clamp(v - boxH / 2 + sign * i * (boxH + 6), minY, maxY);
          let cost = Math.hypot(x + width / 2 - u, y + boxH / 2 - v);
          for (const b of placed)
            if (Math.abs(x - b.x) < width + 5 && Math.abs(y - b.y) < boxH + 5) cost += 10000;
          for (const m of markers)
            if (m.u > x - 10 && m.u < x + width + 10 && m.v > y - 10 && m.v < y + boxH + 10)
              cost += 1800;
          if (cost < score) {
            score = cost;
            best = {
              p,
              x,
              y,
              width,
              height: boxH,
              u,
              v,
              endX: clamp(u, x, x + width),
              endY: clamp(v, y + 6, y + boxH - 6),
            };
          }
        }
      }
      if (score < 1000) break;
    }
    placed.push(best);
  }
  return placed;
}
