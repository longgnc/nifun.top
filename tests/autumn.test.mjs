import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { height } from "../src/world/valley.js";
import { pilot } from "../src/world/roam.js";
import { seam, route } from "../src/world/pass.js";
import { names, isRider } from "../src/world/companions.js";
test("北境接缝与参考片的飞行段", () => {
  for (let x = -340; x < 345; x += 2)
    assert.ok(Math.abs(height(x, -seam) - height(x, -seam - 0.0001)) < 0.001);
  let prev = route(0);
  for (let i = 0; i < 2568; i++) {
    const p = route(i / 60);
    assert.ok(Object.values(p).every(Number.isFinite));
    assert.ok(Math.hypot(prev.x - p.x, prev.z - p.z, prev.y - p.y) < 1.2);
    prev = p;
  }
  assert.equal(Object.keys(names).length, 5);
  assert.deepEqual(Object.keys(names).filter(isRider), ["tang", "yu"]);
});
test("摇杆接管巡游，松手制动，乘龙起降", () => {
  let position;
  const controls = pilot(
    new T.PerspectiveCamera(),
    { clientWidth: 800, clientHeight: 600 },
    { riding: true, pose: ({ pos }) => (position = pos.clone()), hide() {} },
    new T.Scene(),
  );
  let time = 0;
  const step = (n = 1) => {
    let result;
    for (let i = 0; i < n; i++)
      result = controls.update((time += 1 / 60), 1 / 60, 1, { x: 0, y: 0 }, true);
    return result;
  };
  step();
  controls.tour();
  assert.ok(step(30).touring);
  controls.stick(0.7, 0.7);
  assert.equal(step().touring, false);
  step(10);
  controls.stick(0, 0);
  step(100);
  const last = position.clone();
  step(30);
  assert.ok(last.distanceTo(position) < 0.04);
  controls.visit(3);
  step();
  controls.toggle();
  assert.equal(step(95).state, "sword");
  controls.toggle();
  assert.equal(step(95).state, "walk");
});
