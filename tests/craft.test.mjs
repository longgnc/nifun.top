import { test } from "node:test";
import assert from "node:assert/strict";
import { flagstones, planks } from "../src/world/masonry.js";
import { mount } from "../src/world/blades.js";
import { lattice } from "../src/world/joinery.js";
import { outcrops } from "../src/world/atlas.js";
import { clearance } from "../src/world/valley.js";
import { azalea } from "../src/world/riparian.js";

function check(g) {
  const pos = g.getAttribute("position");
  assert.ok(pos.array.every(Number.isFinite));
  assert.ok(g.getAttribute("normal").array.every(Number.isFinite));
  if (g.index) assert.ok(g.index.array.every((i) => i < pos.count));
  return (g.index?.count ?? pos.count) / 3;
}
test("板石和桥板分别保留几何缝、连续地基与轻量远景", () => {
  for (const g of [flagstones(), planks(), azalea()]) {
    const full = check(g);
    assert.ok(full > 120 && check(g.userData.proxy) < full * 0.5);
  }
  for (const g of [flagstones(), planks()]) {
    g.computeBoundingBox();
    assert.ok(Math.abs(g.boundingBox.max.y - 0.5) < 0.007);
    assert.ok(Math.abs(g.boundingBox.min.y + 0.5) < 0.002);
  }
  assert.ok(check(lattice(1)) > 1000);
  for (const { x, z, top } of outcrops) assert.ok(clearance(x, z) > top);
});
test("双座驾装饰按材质合并，快速转向时流苏顶点有效", () => {
  for (const [rider, baseline] of [
    ["riko", 7412],
    ["keqing", 1788],
  ]) {
    const m = mount(rider);
    for (let k = 0; k < 24; k++) m.flow(k * 0.1, k / 20, Math.sin(k));
    const rigid = m.root.children.filter((c) => !c.material.transparent);
    assert.ok(rigid.length <= 6);
    assert.ok(rigid.reduce((a, b) => a + check(b.geometry), 0) >= 10 * baseline);
    for (const mesh of m.root.children) check(mesh.geometry);
  }
});
