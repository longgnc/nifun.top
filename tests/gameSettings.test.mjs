import test from "node:test";
import assert from "node:assert/strict";
import { daylightAt, gameDefaults, gameSettings } from "../src/gameSettings.js";

test("首页主题、固定昼夜和共享时钟可独立选择", () => {
  assert.equal(daylightAt(gameDefaults, 0, true), 1);
  assert.equal(daylightAt(gameDefaults, 0, false), 0);
  assert.equal(daylightAt({ lighting: "night" }, 0, true), 0);
  assert.equal(daylightAt({ lighting: "day" }, 0, false), 1);
  assert.deepEqual(gameSettings({ ...gameDefaults, privateData: "test" }), gameDefaults);
  assert.equal(gameSettings(null), null);
});
test("昼夜过渡连续、周期可重复且按占比变化", () => {
  for (const cycleMinutes of [2, 45, 1440])
    for (const dayPercent of [20, 50, 80]) {
      const settings = { ...gameDefaults, lighting: "cycle", cycleMinutes, dayPercent };
      const period = cycleMinutes * 60;
      const light = (phase, theme = true) => daylightAt(settings, period * phase - 28800, theme);
      assert.equal(light(0), 0);
      assert.equal(light(0.5), 1);
      for (const edge of [0.5 - dayPercent / 200, 0.5 + dayPercent / 200]) {
        assert.ok(Math.abs(light(edge) - 0.5) < 1e-8);
        assert.ok(Math.abs(light(edge) - light(edge + 1, false)) < 1e-8);
        assert.ok(Math.abs(light(edge + 0.001) - light(edge - 0.001)) < 0.03);
      }
    }
});
