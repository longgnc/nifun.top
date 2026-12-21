import test from "node:test";
import assert from "node:assert/strict";
import { mapView, labels, north } from "../src/world/mapView.js";
import { extent } from "../src/world/atlas.js";

test("全图覆盖南北区域，缩放保持光标锚点，横竖屏拖动方向一致", () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    const m = mapView();
    m.resize(w, h);
    for (const x of [-extent, extent])
      for (const z of [north, extent]) {
        const [u, v] = m.project(x, z);
        assert.ok(u > 0 && v > 0 && u < w && v < h);
      }
    const pos = [27, -240],
      original = m.project(...pos);
    m.zoom(3, ...original);
    const [u, v] = m.project(...pos);
    assert.ok(Math.hypot(u - original[0], v - original[1]) < 1e-6);
    m.pan(-10, 23);
    const [a, b] = m.project(...pos);
    assert.ok(Math.hypot(a - u + 10, b - v - 23) < 1e-6);
    m.locate("visitor");
    m.track([{ id: "visitor", pose: { x: 20, z: 77 } }]);
    assert.deepEqual(m.project(20, 77), [w / 2, h / 2]);
    m.pan(1, 1);
    assert.equal(m.view.follow, "");
    m.reset();
    assert.equal(m.view.zoom, 1);
  }
});
test("重叠玩家的名号和 ID 标签分开，保持在视口内", () => {
  const result = labels(
    Array.from({ length: 6 }, (_, i) => ({ u: 201 + i, v: 334, p: { id: i } })),
    390,
    844,
  );
  for (const [i, a] of result.entries()) {
    assert.ok(a.x >= 0 && a.x + a.width <= 390 && a.y >= 0 && a.y + a.height <= 844);
    for (const b of result.slice(i + 1))
      assert.ok(Math.abs(a.x - b.x) >= a.width || Math.abs(a.y - b.y) >= a.height);
  }
});
