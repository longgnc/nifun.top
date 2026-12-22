import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { encounter, flightOrders, structures } from "../src/world/skyFlight.js";
import { flightPaths } from "../src/world/patrol.js";
import { airFloor } from "../src/world/festival.js";
import { clearance, floor } from "../src/world/valley.js";

test("空战按服务器时钟复现，追逐与悬停都有足够的地形和机间余量", () => {
  const modes = new Set(),
    locations = new Set();
  for (let i = 0; i < 24; i++) {
    const event = encounter(i * 89 + 35);
    assert.deepEqual(event, encounter(i * 89 + 35));
    assert.equal(encounter(i * 89 + 81), null);
    locations.add(event.x);
    for (const order of flightOrders(event)) modes.add(order.mode);
    const [a, b] = flightPaths(event);
    for (let t = 0; t < 42; t += 0.125) {
      const x = a(t),
        y = b(t);
      assert.ok(x.distanceTo(y) > 17);
      for (const p of [x, y]) assert.ok(p.y > airFloor(p.x, p.z, clearance(p.x, p.z)) + 6);
    }
  }
  assert.ok(locations.size >= 5);
  assert.equal(modes.size, 5);
});
test("激光在第一处屋瓦、墙壁或地面终止，命中法线朝向射线来源", () => {
  const map = structures(),
    V = T.Vector3;
  const y = floor(10, 10);
  const target = new V(10, y, 10),
    launch = new V(10, y + 60, 10);
  assert.equal(map.trace(launch, target).kind, "ground");
  map.add(new T.BoxGeometry(8, 6, 8), new T.Matrix4().makeTranslation(10, y + 3, 10));
  const hit = map.trace(launch, target);
  assert.equal(hit.kind, "building");
  assert.ok(Math.abs(hit.point.y - y - 6) < 0.001);
  assert.ok(hit.normal.y > 0.999);
  const wall = map.trace(new V(0, y + 4, 10), new V(10, y + 4, 10));
  assert.equal(wall.kind, "building");
  assert.ok(wall.normal.x < -0.999);
  assert.equal(map.trace(launch, new V(10, y + 20, 10)).kind, "air");
});
