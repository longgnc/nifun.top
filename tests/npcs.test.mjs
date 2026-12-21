import { test } from "node:test";
import assert from "node:assert/strict";
import { places, towers, height, solid, clearance } from "../src/world/valley.js";
import { ward, river, breadth } from "../src/world/atlas.js";
import { bank, seam } from "../src/world/pass.js";
import { residentsAt } from "../src/world/npcs.js";
import { expireBrowser } from "../src/world/lobby.js";
import { maxCrowd, defaultCrowd, lifetime } from "../src/world/population.js";
const sites = [
  ...places.map(([x, z, a, k]) => [x, z, a, 5.25 * k, 5.25 * k]),
  ...towers.map(([x, z]) => [x, z, 0, 6.41, 6.41]),
  ...ward.map(([x, z, a, type]) => [x, z, a, type === 5 ? 10.86 : 5.66, type === 5 ? 7.51 : 4.96]),
];
function overlap([x, z, a, w, d], [u, v, b, r, s]) {
  const c = Math.abs(Math.cos(a - b)),
    h = Math.abs(Math.sin(a - b));
  const test = (ang, W, D) =>
    Math.abs((x - u) * Math.cos(ang) - (z - v) * Math.sin(ang)) < W &&
    Math.abs((x - u) * Math.sin(ang) + (z - v) * Math.cos(ang)) < D;
  return (
    test(a, w + r * c + s * h, d + r * h + s * c) && test(b, r + w * c + d * h, s + w * h + d * c)
  );
}
test("建筑旋转屋檐逐对分离，房基避开水道及河岸", () => {
  for (const [i, site] of sites.entries()) {
    const [x, z, a, w, d] = site;
    for (const b of sites.slice(i + 1)) assert.ok(!overlap(site, b), [site, b].join(" / "));
    for (let u = -w; u <= w + 0.001; u += w / 12)
      for (let v = -d; v <= d + 0.001; v += d / 12) {
        const px = x + u * Math.cos(a) + v * Math.sin(a),
          pz = z - u * Math.sin(a) + v * Math.cos(a);
        if (z < -seam) {
          const dist = -pz - seam;
          if (dist > 105 && dist < 544) assert.ok(Math.abs(px - bank(dist)) > 6);
          continue;
        }
        assert.ok(Math.abs(px - river(pz)) > breadth(pz) + 5, site.join());
        assert.ok(height(px, pz) > -14.55, site.join());
        if (i < places.length + towers.length)
          assert.ok(Math.abs(height(px, pz) - height(x, z)) < 0.01);
      }
  }
});
test("共享路线使用公共时间，私有路线独立，关闭后不绘制任何 NPC", () => {
  const people = (shared, seed) => residentsAt({ prefs: defaultCrowd, shared, seed }, 25);
  assert.equal(people(0, 1).length, 20);
  assert.equal(people(50, 1).length, 50);
  assert.notDeepEqual(people(0, 1), people(0, 22));
  assert.deepEqual(people(50, 1), people(50, 22));
  assert.deepEqual(people(6, 1).slice(0, 6), people(6, 22).slice(0, 6));
  assert.deepEqual(
    residentsAt({ prefs: { ...defaultCrowd, enabled: false }, shared: 16, seed: 1 }, 2),
    [],
  );
});
test("逐段检查 NPC 的地面碰撞和飞行净空，包含全部五套角色", () => {
  const cast = new Set(),
    activities = new Set(),
    lines = new Set();
  for (let t = 0; t < 80; t += 0.05) {
    const actors = residentsAt({ prefs: defaultCrowd, shared: maxCrowd, seed: 0 }, t);
    for (const [i, { pose: p, speech }] of actors.entries()) {
      cast.add(p.rider);
      activities.add(p.clip);
      if (speech) lines.add(speech);
      assert.ok(
        p.phase ? p.y > clearance(p.x, p.z) + (p.beast ? 9 : 1) : !solid(p.x, p.z),
        i + " " + t,
      );
      for (const { pose: q } of actors.slice(i + 1))
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y) > 1.1);
    }
  }
  assert.equal(cast.size, 5);
  assert.equal(lines.size, 8);
  for (const k of ["Talk", "Walk", "Run", "Ride", "Pray", "Bye"]) assert.ok(activities.has(k));
});
test("浏览器过期清理仅针对漫游身份和已过期的分窗口昵称", () => {
  const map = new Map([
    ["nifun-garden-key", "test"],
    ["nifun-garden-seen", "2"],
    ["nifun-name-0000000000", "甲"],
    ["nifun-seen-0000000000", "1"],
    ["nifun-name-1111111111", "乙"],
    ["other", "keep"],
  ]);
  const storage = {
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i],
    getItem: (k) => map.get(k),
    removeItem: (k) => map.delete(k),
    setItem: (k, v) => map.set(k, v),
  };
  expireBrowser(storage, lifetime + 1);
  assert.equal(map.get("nifun-garden-key"), "test");
  assert.ok(!map.has("nifun-name-0000000000"));
  assert.ok(map.has("nifun-name-1111111111"));
  expireBrowser(storage, lifetime * 2 + 1);
  assert.ok(!map.has("nifun-garden-key"));
  assert.ok(!map.has("nifun-name-1111111111"));
  assert.equal(map.get("other"), "keep");
});
