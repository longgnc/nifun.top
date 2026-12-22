import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import * as T from "three";
import { pilot } from "../src/world/roam.js";
import {
  program,
  score,
  period,
  highlight,
  contest,
  airFloor,
  cx,
  cz,
  deckY,
  towers,
  obstacle,
} from "../src/world/festival.js";
import { stops } from "../src/world/stops.js";
import { stageLights } from "../src/world/showtime.js";

test("22 段舞曲有配套的动作、音轨和演出时间，跨周期保持同拍", () => {
  assert.equal(program.length, 22);
  let time = 0;
  for (const song of program) {
    const bin = readFileSync("public/assets/festival/" + song.id + ".bin");
    assert.equal(bin.length % 160, 0);
    assert.ok(Math.abs(bin.length / 160 - song.duration * 30) < 1.1);
    assert.ok(song.start + song.length < song.duration + 0.034);
    assert.ok(statSync("public/assets/festival/" + song.id + ".mp3").size > 50000);
    assert.ok(song.accents.length);
    for (const t of song.accents) {
      const show = highlight(song, t);
      assert.equal(show.weight, 1);
      assert.equal(score(time + t + period * 5).song.id, song.id);
      assert.equal(highlight(song, 0), null);
    }
    time += song.length;
  }
  assert.equal(score(period + 0.003).song, program[0]);
});
test("持久化队形按 ID 隔离，自动避开被占用的跟跳位，尊重 NPC 开关", () => {
  const data = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  });
  const pos = { x: cx, z: cz, y: deckY },
    peers = new Map(),
    p = { id: "alpha" };
  try {
    const stage = contest(),
      crowd = stage.prepare(pos, 30, p, peers, true);
    assert.equal(crowd.length, 15);
    assert.equal(new Set(crowd.map((c) => c.name)).size, 3);
    assert.ok(
      crowd.every((c) => c.pose.time === stage.track.time && c.pose.clip === stage.track.song.clip),
    );
    const slot = stage.toggle();
    stage.change();
    const mode = stage.prompt.form;
    peers.set("guest", { pose: { ...slot, y: deckY } });
    const next = contest();
    next.prepare(pos, 30, p, peers, true);
    assert.equal(next.prompt.form, mode);
    assert.notEqual(slot.x, next.toggle().x);
    next.stop();
    assert.equal(
      next.prepare(pos, 30, { id: "beta", prefs: { enabled: false } }, peers, true).length,
      0,
    );
    assert.notEqual(next.prompt.form, mode);
    assert.equal(stage.prepare({ ...pos, y: 12 }, 30, p, peers, true), null);
    assert.equal(stage.active, null);
  } finally {
    delete globalThis.localStorage;
  }
});
test("广场进入跟跳，镜头接管、手动退出、重新起飞降落", () => {
  const camera = new T.PerspectiveCamera(),
    scene = new T.Scene();
  const controls = pilot(
    camera,
    { clientWidth: 1440, clientHeight: 900 },
    { pose: (frame) => frame, hide() {} },
    scene,
  );
  function update(clock) {
    controls.prepare(clock, {}, new Map());
    return controls.update(clock, 1 / 60, 1, { x: 0, y: 0 }, true);
  }
  update(0);
  controls.visit(stops.findIndex((a) => a[0] === "舞道大会"));
  assert.ok(update(0).dance);
  controls.join();
  const start = update(0);
  assert.equal(start.acoustics.clip, "Fest01");
  const rest = camera.position.clone();
  const peak = program[0].accents[0];
  scene.userData.stageCamera = false;
  assert.ok(update(peak).dance.show);
  assert.ok(rest.distanceTo(camera.position) < 0.001);
  scene.userData.stageCamera = true;
  assert.ok(update(peak).dance.show);
  assert.ok(rest.distanceTo(camera.position) > 1);
  controls.look(18, 9);
  update(peak + 0.1);
  const look = camera.position.clone();
  update(peak + 0.65);
  assert.ok(camera.position.distanceTo(look) < 0.001);
  controls.key("KeyW", true);
  controls.key("KeyW", false);
  assert.equal(update(peak + 1).dance.joined, false);
  controls.toggle();
  for (let i = 0; i < 100; i++) update(10 + i / 60);
  assert.equal(update(12).state, "sword");
  controls.toggle();
  for (let i = 0; i < 100; i++) update(12 + i / 60);
  assert.equal(update(14).state, "walk");
  assert.equal(controls.position.y, deckY);
  for (const t of towers) {
    assert.ok(obstacle(t.x, t.z));
    assert.ok(airFloor(t.x, t.z, 0) > deckY + t.tiers * 4.6);
  }
});
test("Showtime 时间重采样不会产生无效顶点或残留特效", () => {
  const s = new T.Group(),
    lights = stageLights(s, new T.Texture(), false);
  for (let dt = -1.65; dt < 2.35; dt += 0.067) {
    lights(highlight(program[0], program[0].accents[0] + dt));
    s.traverse((o) => {
      if (o.isInstancedMesh) assert.ok(o.instanceMatrix.array.every(Number.isFinite));
    });
  }
  lights(null);
  assert.equal(s.children[0].visible, false);
});
