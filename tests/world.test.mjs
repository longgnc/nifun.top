import { resolution } from "../src/world/resolution.js";
import { visibility } from "../src/world/visibility.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { pilot } from "../src/world/roam.js";
import { floor, landing, clearance } from "../src/world/valley.js";

const bin = readFileSync(new URL("../src/assets/garden/tingwan.glb", import.meta.url));
const actor = JSON.parse(bin.subarray(20, 20 + bin.readUInt32LE(12)));
test("角色面部、眼睛与唇部使用独立几何，不采样图像", () => {
  for (const name of ["face", "sclera", "pupil", "limbus", "lip", "rose", "lash", "brow", "lids"]) {
    const node = actor.nodes.find((n) => n.name === "head_" + name);
    assert.ok(node, name);
    for (const { attributes, material } of actor.meshes[node.mesh].primitives) {
      assert.ok(attributes.POSITION !== undefined);
      assert.equal(attributes.TEXCOORD_0, undefined);
      assert.equal(actor.materials[material].pbrMetallicRoughness?.baseColorTexture, undefined);
    }
  }
});
test("御剑与收剑必须完成过渡，空中不能直接切回步行", async () => {
  // Exercise the exported hierarchy without a GPU or browser image decoder.
  const json = structuredClone(actor);
  for (const m of json.materials) delete m.pbrMetallicRoughness?.baseColorTexture;
  const payload = bin.subarray(28 + bin.readUInt32LE(12));
  const jsonText = JSON.stringify(json);
  const text = jsonText.padEnd(Math.ceil(jsonText.length / 4) * 4, " ");
  const blob = new Uint8Array(28 + text.length + payload.length);
  const header = new DataView(blob.buffer);
  [0x46546c67, 2, blob.length, text.length, 0x4e4f534a].forEach((v, i) =>
    header.setUint32(i * 4, v, true),
  );
  blob.set(new TextEncoder().encode(text), 20);
  header.setUint32(20 + text.length, payload.length, true);
  header.setUint32(24 + text.length, 0x004e4942, true);
  blob.set(payload, 28 + text.length);
  const { scene: model } = await new GLTFLoader().parseAsync(blob.buffer, "");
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

test("4K 持续超时才降档，稳定后回升，忽略后台暂停", () => {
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
