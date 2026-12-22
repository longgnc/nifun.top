import { cx, cz, dockZ, radius, towers as palaces } from "./festival.js";
import { places, towers } from "./valley.js";
import { extent, streets, stops, ward } from "./atlas.js";
import { north as top, length as span, labels } from "./mapView.js";
const sites = [
  ["庭院", 0, 0],
  ...stops.filter(([n]) => !["云上观澜", "山海全景", "枫门", "云海", "云阙远眺"].includes(n)),
];
import relief from "../assets/garden/chart.webp";

const paper = new Image();
paper.src = relief;
const buildings = [...ward, ...places, ...towers];
export function chart(canvas, players, focus, mini = false, map = null) {
  const c = canvas.getContext("2d");
  let w = canvas.width,
    h = canvas.height;
  const wide = !!map?.view.wide;
  if (!mini) {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    w = map.view.width;
    h = map.view.height;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  const screenW = w,
    screenH = h;
  const center = mini ? players.find((p) => p.id === focus)?.pose : map.view;
  const s = mini ? Math.min(w, h) / (center?.phase ? 148 : 66) : center.base * center.zoom;
  c.save();
  if (wide) {
    c.translate(0, h);
    c.rotate(-Math.PI / 2);
    [w, h] = [h, w];
  }
  const X = (x) => w / 2 + (x - (center?.x ?? 0)) * s,
    Y = (z) => h / 2 + (z - (center?.z ?? (top + extent) / 2)) * s;
  const project = (x, z) => (mini ? [X(x), Y(z)] : map.project(x, z));
  const base = paper;
  if (!base.naturalWidth) {
    c.restore();
    return [];
  }
  const left = X(-extent),
    up = Y(top),
    bw = extent * 2 * s,
    bh = span * s;
  c.fillStyle = "#20332e";
  c.fillRect(0, 0, w, h);
  // A muted continuation around the playable boundary fills ultra-wide displays.
  if (!mini) {
    c.globalAlpha = 0.38;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (!i && !j) continue;
        c.save();
        c.translate(left + (i === 1 ? 2 * bw : 0), up + (j === 1 ? 2 * bh : 0));
        c.scale(i ? -1 : 1, j ? -1 : 1);
        c.drawImage(base, 0, 0, bw, bh);
        c.restore();
      }
    c.globalAlpha = 1;
  }
  c.drawImage(base, left, up, bw, bh);
  if (!mini) {
    c.strokeStyle = "#eadaac88";
    c.lineWidth = 1;
    c.strokeRect(left, up, bw, bh);
    const step = s < 1 ? 100 : s < 3 ? 50 : s < 8 ? 20 : 10;
    c.lineWidth = 0.8;
    c.strokeStyle = "#ece2b928";
    c.beginPath();
    for (let n = -1100; n < 400; n += step) {
      c.moveTo(X(n), 0);
      c.lineTo(X(n), h);
      c.moveTo(0, Y(n));
      c.lineTo(w, Y(n));
    }
    c.stroke();
  }
  const box = (x, z, a, b) => c.fillRect(X(x - a / 2), Y(z - b / 2), a * s, b * s);
  for (const [x, z, heading = 0, type] of buildings) {
    if (X(x) < -12 * s || X(x) > w + 12 * s || Y(z) < -12 * s || Y(z) > h + 12 * s) continue;
    const width = type === 5 ? 17 : 8,
      depth = type === 5 ? 11 : 6;
    c.save();
    c.translate(X(x), Y(z));
    c.rotate(-heading);
    c.fillStyle = "#30261999";
    c.fillRect(-width * s * 0.47, -depth * s * 0.4, width * s, depth * s);
    c.fillStyle = "#dec194";
    c.fillRect(-width * s * 0.5, -depth * s * 0.5, width * s, depth * s);
    if (s > 1.3) {
      c.fillStyle = "#916545";
      c.fillRect(-width * s * 0.45, -depth * s * 0.42, width * s * 0.9, depth * s * 0.84);
      c.fillStyle = "#dba872";
      c.fillRect(-width * s * 0.45, -0.3 * s, width * s * 0.9, 0.6 * s);
    }
    c.restore();
  }
  if (!mini || center?.y > 85) {
    c.save();
    c.strokeStyle = "#efcf83";
    c.lineWidth = 1.3;
    for (const r of [radius, 26, 17]) {
      c.beginPath();
      c.arc(X(cx), Y(cz), r * s, 0, Math.PI * 2);
      c.fillStyle = r === radius ? "#244353" : "#478487";
      c.fill();
      c.stroke();
    }
    c.fillStyle = "#f6d69a";
    box(cx, cz + 51, 6, 7);
    c.beginPath();
    c.arc(X(cx), Y(dockZ), 8.6 * s, 0, Math.PI * 2);
    c.fillStyle = "#477974";
    c.fill();
    c.stroke();
    c.fillStyle = "#f6d69a";
    for (const p of palaces) box(p.x, p.z, p.w * 1.6, p.w * 1.6);
    for (const x of [-12, 0, 12]) box(cx + x, cz, 3, 3);
    c.restore();
  }
  c.fillStyle = "#f2d3a8";
  box(0, 0, 10, 6);
  if (center) {
    c.fillStyle = "#926a47";
    box(0, 0, 9.2, 5.2);
    c.fillStyle = "#dbc194";
    box(0, 0, 9.6, 0.42);
    c.fillStyle = "#2e6f7d";
    c.beginPath();
    c.ellipse(X(1), Y(8.45), 6.4 * s, 3.5 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ddcba6";
    for (let i = 0; i < 11; i++)
      box(2.42 + i * 0.228 + Math.sin(i * 1.8) * 0.174, 5.37 + i * 0.57, 0.68, 0.46);
    c.beginPath();
    c.lineWidth = 1;
    c.strokeStyle = mini ? "#f8e9bc26" : "transparent";
    for (let n = -350; n <= 350; n += 25) {
      c.moveTo(X(n), 0);
      c.lineTo(X(n), h);
    }
    for (let n = -1050; n <= 350; n += 25) {
      c.moveTo(0, Y(n));
      c.lineTo(w, Y(n));
    }
    c.stroke();
  }
  c.strokeStyle = "#f8d5989c";
  c.lineCap = "round";
  c.lineWidth = Math.max(1.6, s * 2.5);
  for (const [a, b, d, e] of streets) {
    c.beginPath();
    c.moveTo(X(a), Y(b));
    c.lineTo(X(d), Y(e));
    c.stroke();
  }
  c.restore();
  w = screenW;
  h = screenH;
  c.textBaseline = "middle";
  c.font = mini ? "bold 26px serif" : w < 620 ? "bold 12px serif" : "bold 16px serif";
  for (const [label, x, z] of sites) {
    const [u, v] = project(x, z);
    if (u < 0 || v < 0 || u > w || v > h) continue;
    c.fillStyle = "#ffe7b6";
    c.fillRect(u - 3, v - 3, 6, 6);
    c.textAlign = u > w * 0.64 ? "right" : "left";
    const tx = u + (u > w * 0.64 ? -13 : 13);
    c.lineWidth = 4;
    c.strokeStyle = "#1e1e18a8";
    c.strokeText(label, tx, v - 13);
    c.fillText(label, tx, v - 13);
  }
  const now = performance.now();
  // Spread coincident markers while retaining a leader to the true position.
  const markers = [];
  for (const p of players) {
    if (!p.pose) continue;
    const [x, z] = project(p.pose.x, p.pose.z);
    if (x < 0 || x > w || z < 0 || z > h) continue;
    let u = x,
      v = z;
    const gap = mini ? 24 : 18;
    for (let i = 1; i <= 120 && markers.some((m) => Math.hypot(m.u - u, m.v - v) < gap); i++) {
      const r = gap * Math.sqrt(i) * 0.75;
      u = x + r * Math.sin(i * 2.4);
      v = z + r * Math.cos(i * 2.4);
    }
    markers.push({ p, x, z, u, v });
  }
  const pins = mini ? [] : labels(markers, w, h);
  for (const pin of pins) {
    c.strokeStyle = pin.p.color;
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(pin.u, pin.v);
    c.lineTo(pin.endX, pin.endY);
    c.stroke();
  }
  for (const { p, x, z, u, v } of markers.reverse()) {
    if (!p.pose) continue;
    c.strokeStyle = p.color;
    c.lineWidth = 4;
    c.beginPath();
    for (const a of p.path) if (now - a.t < 10000) c.lineTo(...project(a.x, a.z));
    c.stroke();
    c.save();
    if (x !== u || z !== v) {
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(x, z);
      c.lineTo(u, v);
      c.stroke();
    }
    c.translate(u, v);
    if (mini && p.id === focus) {
      c.rotate(Math.PI - p.pose.angle);
      c.fillStyle = "#fff3cc29";
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, 106, -2.08, -1.06);
      c.fill();
      c.rotate(p.pose.angle - Math.PI);
    }
    c.scale(mini ? 0.8 : 0.68, mini ? 0.8 : 0.68);
    c.rotate(Math.PI - p.pose.angle - (wide ? Math.PI / 2 : 0));
    c.fillStyle = p.color;
    c.strokeStyle = "#231e16";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, -17);
    c.lineTo(11, 11);
    c.lineTo(0, 7);
    c.lineTo(-11, 11);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  }
  return pins;
}
