import test from "node:test";
import assert from "node:assert/strict";
import { soundField } from "../src/world/soundscape.js";
import { stream, seam } from "../src/world/pass.js";
const sample = (x, y, z, opts = {}) =>
  soundField({ pos: { x, y, z }, ground: 0, yaw: 0, speed: 0, climb: 0, phase: 0, ...opts });
test("water follows the waterfall and camera orientation", () => {
  const x = stream(365),
    z = -seam - 365;
  const bank = sample(x, 32, z);
  assert.ok(bank.water > sample(x, 233, z).water * 5);
  assert.ok(bank.pan < 0 && sample(x, 32, z, { yaw: Math.PI }).pan > 0);
  assert.ok(sample(-50, 0, -186).water > 0.95);
});
test("wind distinguishes flight, diving and walking, with local ground cover", () => {
  const flight = sample(10, 55, 10, { phase: 1, speed: 19 });
  assert.ok(
    flight.air > 0 && flight.air < sample(10, 55, 10, { phase: 1, speed: 19, climb: -12 }).air,
  );
  assert.equal(sample(10, 0, 10, { speed: 4 }).air, 0);
  assert.ok(sample(-119, 2, -134).stone);
  assert.ok(sample(-50, 37, -seam - 269).canopy > 0.95);
});
