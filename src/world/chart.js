import { height, trunks } from "./valley.js";
import { extent, river, streets, stops, ward, breadth } from "./atlas.js";
import { seam, bank, farm } from "./pass.js";
const top = -seam - 684,
  span = extent - top;
const sites = [
  ["庭院", 0, 0],
  ...stops.filter(([n]) => !["云上观澜", "山海全景", "枫门", "云海"].includes(n)),
];
let paper;
function landscape() {
  if (paper) return paper;
  paper = document.createElement("canvas");
  const w = (paper.width = 350),
    h = (paper.height = 700),
    c = paper.getContext("2d"),
    pixels = c.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    const z = top + (j * span) / h,
      bend = z < -seam ? bank(-z - seam) : river(z);
    for (let i = 0; i < w; i++) {
      const x = ((2 * i) / w - 1) * extent,
        y = height(x, z);
      const shade =
        Math.max(-12, Math.min(14, (y - height(x - 3, z - 3)) * 1.05)) + Math.sin(i * 4 + j) * 1.3;
      const wet = Math.abs(x - bend) < (z < -seam ? 9 : breadth(z));
      const v = shade + Math.min(54, y * 0.4) + (y > 0 && y % 24 < 1.1 ? 5 : 0);
      const autumn = Math.max(0, Math.min(1, (-z - 260) / 350));
      const base = wet ? [51, 105, 113] : [64 + 42 * autumn, 86 + 3 * autumn, 69 - 12 * autumn];
      const k = (j * w + i) * 4;
      for (let n = 0; n < 3; n++) pixels.data[k + n] = base[n] + (wet ? shade : v);
      pixels.data[k + 3] = 255;
    }
  }
  c.putImageData(pixels, 0, 0);
  return paper;
}
export function chart(canvas, players, focus, mini = false) {
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height;
  const center = players.find((p) => p.id === focus)?.pose;
  const s = center
    ? Math.min(w, h) / (mini ? (center.phase ? 148 : 66) : 32)
    : Math.min(w / (extent * 2 + 30), h / (span + 30));
  const X = (x) => w / 2 + (x - (center?.x ?? 0)) * s,
    Y = (z) => h / 2 + (z - (center?.z ?? (top + extent) / 2)) * s;
  c.fillStyle = "#252e28";
  c.fillRect(0, 0, w, h);
  c.drawImage(landscape(), X(-extent), Y(top), extent * 2 * s, span * s);
  const box = (x, z, a, b) => c.fillRect(X(x - a / 2), Y(z - b / 2), a * s, b * s);
  c.fillStyle = "#ead4ab77";
  for (const [x, z] of [...ward, ...farm]) box(x, z, 7, 6);
  c.fillStyle = "#f2d3a8";
  box(0, 0, 10, 6);
  if (center) {
    c.fillStyle = "#926a47";
    box(0, 0, 9.2, 5.2);
    c.fillStyle = "#dbc194";
    box(0, 0, 9.6, 0.42);
    c.fillStyle = "#acbb8199";
    for (const [x, z] of trunks) {
      c.beginPath();
      c.arc(X(x), Y(z), s * 1.86, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "#2e6f7d";
    c.beginPath();
    c.ellipse(X(1), Y(8.45), 6.4 * s, 3.5 * s, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ddcba6";
    for (let i = 0; i < 11; i++)
      box(2.42 + i * 0.228 + Math.sin(i * 1.8) * 0.174, 5.37 + i * 0.57, 0.68, 0.46);
    c.beginPath();
    c.lineWidth = 1;
    c.strokeStyle = "#f8e9bc26";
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
  c.lineWidth = Math.max(1.6, s * 2.5);
  for (const [a, b, d, e] of streets) {
    c.beginPath();
    c.moveTo(X(a), Y(b));
    c.lineTo(X(d), Y(e));
    c.stroke();
  }
  c.textBaseline = "middle";
  c.font = mini ? "bold 26px serif" : "bold 23px serif";
  for (const [label, x, z] of sites) {
    const u = X(x),
      v = Y(z);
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
    const x = X(p.pose.x),
      z = Y(p.pose.z);
    if (x < 0 || x > w || z < 0 || z > h) continue;
    let u = x,
      v = z;
    const gap = mini ? 24 : 28;
    for (let i = 1; i <= 120 && markers.some((m) => Math.hypot(m.u - u, m.v - v) < gap); i++) {
      const r = gap * Math.sqrt(i) * 0.75;
      u = x + r * Math.sin(i * 2.4);
      v = z + r * Math.cos(i * 2.4);
    }
    markers.push({ p, x, z, u, v });
  }
  for (const { p, x, z, u, v } of markers.reverse()) {
    if (!p.pose) continue;
    c.strokeStyle = p.color;
    c.lineWidth = 4;
    c.beginPath();
    for (const a of p.path) if (now - a.t < 10000) c.lineTo(X(a.x), Y(a.z));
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
    if (mini) c.scale(0.8, 0.8);
    c.rotate(Math.PI - p.pose.angle);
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
}
