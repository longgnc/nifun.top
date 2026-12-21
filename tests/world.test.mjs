import { resolution, renderSize } from "../src/world/resolution.js";
import { visibility } from "../src/world/visibility.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { pilot } from "../src/world/roam.js";
import { stops, extent, ward, river, crossings } from "../src/world/atlas.js";
import { floor, landing, clearance, height, solid } from "../src/world/valley.js";

import { traveller } from "../src/world/traveller.js";
import { services, management, shortcuts } from "../src/assets/qingningServices.js";
const models = ["riko", "keqing"].map(
  (id) => new URL("../public/assets/avatars/" + id + ".glb", import.meta.url),
);
test("服务入口使用 HTTPS，应用官网、安装包与管理入口区分开", () => {
  const all = [...services, ...management];
  assert.equal(new Set(all.map((s) => s.url)).size, all.length);
  for (const s of all) assert.equal(new URL(s.url).protocol, "https:");
  assert.equal(shortcuts.length, 12);
  for (const s of shortcuts) assert.ok(services.includes(s));
  assert.match(shortcuts[2].url, /\.apk$/);
});
async function loadModel(path) {
  const bin = readFileSync(path);
  const json = JSON.parse(bin.subarray(20, 20 + bin.readUInt32LE(12)));
  for (const m of json.materials) delete m.pbrMetallicRoughness.baseColorTexture;
  const payload = bin.subarray(28 + bin.readUInt32LE(12));
  const jsonText = new TextEncoder().encode(JSON.stringify(json));
  const text = new Uint8Array(Math.ceil(jsonText.length / 4) * 4).fill(32);
  text.set(jsonText);
  const blob = new Uint8Array(28 + text.length + payload.length);
  const header = new DataView(blob.buffer);
  [0x46546c67, 2, blob.length, text.length, 0x4e4f534a].forEach((v, i) =>
    header.setUint32(i * 4, v, true),
  );
  blob.set(text, 20);
  header.setUint32(20 + text.length, payload.length, true);
  header.setUint32(24 + text.length, 0x004e4942, true);
  blob.set(payload, 28 + text.length);
  return new GLTFLoader().parseAsync(blob.buffer, "");
}
test("两套角色支持全部动作、换剑与衣发骨骼响应", { skip: !models.every(existsSync) }, async () => {
  const scene = new T.Scene();
  for (const [i, file] of models.entries()) {
    const gltf = await loadModel(file);
    assert.equal(gltf.animations.length, 18);
    for (const name of ["Walk", "Run", "Jump", "IdleC", "Walk_back", "Walk_R", "Run_L", "Bye"]) {
      const clip = gltf.animations.find((a) => a.name === name);
      assert.ok(clip?.duration > 0 && clip.tracks.length >= 46);
    }
    const char = traveller(gltf, scene, i ? "keqing" : "riko");
    const sword = scene.getObjectByName(i ? "霆霓" : "铃月");
    const hair = gltf.scene.getObjectByName(i ? "辫髮_6_1_R" : "joint5");
    const skirt = gltf.scene.getObjectByName(i ? "裙_2_8" : "SkirtRc");
    const before = [hair, skirt].map((b) => b.quaternion.clone());
    for (let n = 0; n < 90; n++)
      char.pose({
        t: n / 60,
        dt: 1 / 60,
        pos: new T.Vector3(0, 1, 0),
        bank: 0.16,
        angle: 0.5,
        phase: 1,
        forward: 1,
        right: 0,
        speed: 23,
        ground: 0,
        climb: 1,
      });
    assert.equal(sword.visible, true);
    for (const [idx, bone] of [hair, skirt].entries())
      assert.ok(bone.quaternion.angleTo(before[idx]) > 0.005);
    scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
    char.hide();
    assert.equal(sword.parent.visible, false);
  }
});
test("御剑与收剑必须完成过渡，空中换角色不丢失飞行状态", () => {
  const model = { pose() {}, hide() {}, perform() {} };
  const control = pilot(
    new T.PerspectiveCamera(),
    { clientWidth: 1280, clientHeight: 720 },
    model,
    new T.Scene(),
  );
  let t = 0;
  function step(n) {
    let result;
    for (let i = 0; i < n; i++)
      result = control.update((t += 1 / 60), 1 / 60, 1, { x: 0, y: 0 }, true);
    return result;
  }
  assert.equal(step(1).state, "walk");
  control.toggle();
  assert.equal(step(22).state, "launch");
  control.toggle();
  assert.equal(step(50).state, "sword");
  control.key("Space", true);
  assert.ok(step(55).altitude > 2.5);
  control.key("Space", false);
  control.equip({ ...model });
  assert.equal(step(1).state, "sword");
  control.toggle();
  assert.match(step(1).note, /2.5/);
  control.key("ShiftLeft", true);
  assert.equal(step(120).state, "sword");
  control.key("ShiftLeft", false);
  control.toggle();
  assert.equal(step(27).state, "land");
  assert.equal(step(40).state, "walk");
  assert.equal(landing(0, 0), false);
  assert.equal(landing(1, 8), false);
  assert.ok(clearance(0, 0) > 6);
  assert.ok(floor(-48, 0) > -13);
});

test("自动画质持续超时才降档，稳定后回升，忽略后台暂停", () => {
  const sample = resolution();
  const run = (n, dt) => Array.from({ length: n }, () => sample(dt, true)).at(-1);
  assert.equal(run(90, 1 / 60), 1);
  assert.equal(sample(7, true), 1);
  assert.equal(run(30, 1 / 60), 1);
  const reduced = run(26, 0.04);
  assert.ok(reduced < 1 && reduced > 0);
  assert.equal(run(65, 1 / 60), reduced);
  assert.equal(run(500, 1 / 60), 1);
});

test("实例分块剔除、近远替换与返回原位置保留颜色和变换", () => {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(45, 1, 0.1, 500);
  const tree = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 3);
  tree.userData = { proxy: new T.TetrahedronGeometry(), detail: 10, range: 80 };
  for (const [i, z] of [-5, -24, 6].entries()) {
    tree.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 0, z));
    tree.setColorAt(i, new T.Color().setRGB(i / 3, 0, 0));
  }
  scene.add(tree);
  const update = visibility(scene);
  const low = scene.children[1],
    mirror = scene.children[2];
  function check(high, mid, index) {
    update(camera, 1);
    assert.equal(tree.count, high);
    assert.equal(low.count, mid);
    assert.equal(mirror.count, 3);
    if (high) {
      const color = new T.Color();
      tree.getColorAt(0, color);
      assert.ok(Math.abs(color.r - index / 3) < 1e-5);
      assert.equal(tree.instanceMatrix.array[14], [-5, -24, 6][index]);
    }
  }
  check(1, 1, 0);
  camera.rotation.y = Math.PI;
  check(1, 0, 2);
  camera.position.x = 140;
  check(0, 0);
  camera.position.x = 0;
  camera.rotation.y = 0;
  check(1, 1, 0);
});
test("蓬莱地图的面积、游览点、两条跨河主街和瀑布落差", () => {
  assert.ok(Math.abs((extent * 2) ** 2 - 310 * 310 * 5) < 0.001);
  assert.equal(ward.length, 114);
  assert.equal(height(-87, -174), 26);
  assert.ok(solid(-87, -174) && landing(-87, -167));
  const pilotView = pilot(
    new T.PerspectiveCamera(),
    { clientWidth: 1440, clientHeight: 900 },
    { hide() {}, pose() {} },
    new T.Scene(),
  );
  const frame = () => pilotView.update(1, 1 / 60, 1, { x: 0, y: 0 }, true);
  frame();
  for (const [i, [label, x, z, , , air]] of stops.entries()) {
    assert.ok(Math.abs(x) < extent && z >= -1052.27 && z < extent);
    assert.ok(air ? air > clearance(x, z) : landing(x, z), label);
    pilotView.visit(i);
    const arrived = frame();
    assert.equal(arrived.state, air ? "sword" : "walk");
    assert.equal(arrived.note, label);
  }
  for (const z of crossings) {
    for (let x = -217; x < 167; x += 0.5) assert.ok(!solid(x, z), x + "," + z);
    assert.ok(floor(river(z), z) > height(river(z), z) + 3);
    assert.equal(landing(river(z), z + 5), true);
    assert.equal(landing(river(z), z + 9), false);
    assert.equal(landing(river(z), z - 5), false);
  }
  assert.ok(height(-50, -251) - height(-50, -187) > 90);
  assert.ok(clearance(-50, -218) > 78);
});
test("画质档位遵守显像比例，自动模式适配设备，手动固定渲染预算", () => {
  const sample = resolution();
  const lower = Array.from({ length: 125 }, () => sample(0.032, true)).at(-1);
  assert.ok(lower < 1);
  assert.equal(sample(0.1, false), 1);
  for (const [key, size] of Object.entries({ low: 1280, hd: 1920, qhd: 2560, uhd: 3840 })) {
    assert.deepEqual(renderSize(1600, 900, 1, key, lower), {
      width: size,
      height: (size * 9) / 16,
    });
    assert.deepEqual(renderSize(900, 1600, 2, key, lower), {
      width: (size * 9) / 16,
      height: size,
    });
  }
  assert.deepEqual(renderSize(2560, 1440, 2, "auto", 1), { width: 3840, height: 2160 });
  assert.deepEqual(renderSize(1440, 900, 1, "auto", 1), { width: 1440, height: 900 });
  assert.deepEqual(renderSize(3840, 2160, 1, "auto", 0.5), { width: 1920, height: 1080 });
  assert.equal(sample(0.016, true), 1);
  assert.ok(resolution(true)(0.016, true) < 0.5);
});
