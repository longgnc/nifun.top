import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { orchardTree } from "../src/world/branches.js";
import { karst, bakeHorizon } from "../src/world/relief.js";
import { tiles, eaveCaps } from "../src/world/towns.js";
import { cascades } from "../src/world/cascades.js";

function meshCount(geometry) {
  const { position, normal } = geometry.attributes;
  assert.ok(position.array.every(Number.isFinite));
  assert.ok(normal.array.every(Number.isFinite));
  assert.ok(geometry.index.array.every((i) => i < position.count));
  return geometry.index.count / 3;
}

test("近景岩峰、殿顶、林木枝干与双瀑网格有效，远景切换简化模型", () => {
  const scene = new T.Scene();
  cascades(scene, { value: 0 }, () => {}, [], null);
  const mountain = karst(83);
  // Triangle baselines from 76f95da, including both caps on the old cylinder.
  for (const [near, far, before] of [
    [mountain, mountain.userData.proxy, 26 * 18 * 2],
    [tiles(36), tiles(12), 36 * 5 * 4 * 2],
    [orchardTree(true), orchardTree(true, true), 226],
    [orchardTree(false), orchardTree(false, true), 226],
  ]) {
    const n = meshCount(near);
    assert.ok(n >= 5 * before);
    assert.ok(meshCount(far) < n / 4);
  }
  assert.ok(meshCount(eaveCaps()) > 0);
  const water = scene.getObjectByName("Twin falls").geometry;
  assert.ok(meshCount(water) >= 5 * 48 * 32 * 2 * 7);
  assert.equal(water.attributes.margin.count, water.attributes.position.count);
});
test("山背的天空遮蔽低于开阔地，平地保留完整采光", () => {
  const grid = [-2, -1, 0, 1, 2],
    g = new T.PlaneGeometry(4, 4, 4, 4);
  g.rotateX(-Math.PI / 2);
  bakeHorizon(g, grid);
  assert.equal(g.attributes.exposure.getX(12), 1);
  g.attributes.position.setY(16, 5);
  bakeHorizon(g, grid);
  assert.ok(g.attributes.exposure.getX(12) < 0.7);
  assert.ok(g.attributes.exposure.array.every((v) => v >= 0.3 && v <= 1));
});
