import { fixedMount } from "../src/world/roster.js";
import { carrier } from "../src/world/carriers.js";
import { choreography, skeleton } from "../src/world/dancePose.js";
import { program } from "../src/world/festival.js";
import { jumpMotion, apex, touchdown } from "../src/world/jump.js";
import { directorRoute, directorTime, previewTime } from "../src/world/pass.js";
import { movesFor, boundAction } from "../src/world/moves.js";
import { meter } from "../src/world/streaming.js";
import { dragon } from "../src/world/companions.js";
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
  for (const m of json.materials)
    for (const p of [m, m.pbrMetallicRoughness || {}])
      for (const field of Object.keys(p)) if (field.endsWith("Texture")) delete p[field];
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
function walker(model, scene = new T.Scene()) {
  const controls = pilot(
    new T.PerspectiveCamera(),
    { clientWidth: 1440, clientHeight: 900 },
    model,
    scene,
  );
  let t = 0;
  const tick = (n = 1) => {
    let f;
    for (let i = 0; i < n; i++) f = controls.update((t += 1 / 60), 1 / 60, 1, { x: 0, y: 0 }, true);
    return f;
  };
  tick();
  return { controls, tick };
}
test("导演模式在空中返航，回到同一位置，鼠标和按键随时接管", () => {
  const { controls, tick } = walker({ riding: true, pose() {}, hide() {} });
  const start = directorRoute(0);
  controls.tour();
  let previous = new T.Vector3(start.x, start.y, start.z),
    f,
    peak = 0;
  for (let i = 0; i < Math.ceil(60 * directorTime) + 4; i++) {
    f = tick();
    const pos = f.acoustics.pos;
    peak = Math.max(peak, pos.distanceTo(previous));
    previous.copy(pos);
    if (i === Math.ceil(60 * previewTime) + 15) assert.ok(f.returning);
  }
  assert.ok(peak < 1.2, String(peak));
  assert.equal(f.touring, false);
  assert.ok(previous.distanceTo(start) < 0.01);
  for (const cancel of [
    () => controls.look(3, 1),
    () => controls.zoom(3),
    () => controls.key("KeyD", true),
    () => controls.stick(0.6, 0),
  ]) {
    controls.tour();
    tick(11);
    cancel();
    assert.equal(tick().touring, false);
  }
});
test("角色切换进度按子任务累计且不会倒退", () => {
  const log = [],
    m = meter((x) => log.push(x));
  const a = m.part("role", 0.4),
    b = m.part("mount", 0.5);
  a(0.5);
  b(1);
  a(0.4);
  a(1);
  m.set(1);
  assert.deepEqual(log, [0.2, 0.7, 0.9, 1]);
});
const rigFile = (id) => new URL("../public/assets/avatars/" + id + ".glb", import.meta.url);
const readyFor = (ids) => ({ skip: !ids.every((id) => existsSync(rigFile(id))) });
const roster = ["riko", "thunder", "yu", "tang", "cord", ...Object.keys(fixedMount)];
test(
  "十套实装骨架分开播放 Walk 和 Run，动作菜单和快捷键对应实装动作",
  readyFor(roster),
  async () => {
    for (const file of roster) {
      const id = file === "thunder" ? "keqing" : file;
      const data = await loadModel(rigFile(file)),
        scene = new T.Scene();
      const actor = traveller(data, scene, id);
      const { controls, tick } = walker(actor, scene);
      const clips = movesFor(id);
      for (const [move, , key] of Object.values(clips).flat()) {
        assert.ok(
          data.animations.some((c) => c.name === move),
          move,
        );
        if (key) assert.equal(boundAction(clips, (/\d/.test(key) ? "Digit" : "Key") + key), move);
        controls.perform(move);
        assert.equal(tick().acoustics.clip, move);
      }
      for (const shift of ["ShiftLeft", "ShiftRight"])
        for (const key of ["KeyW", "ArrowUp", "ArrowLeft", "KeyS", "KeyD"]) {
          controls.key(key, true);
          assert.match(tick(2).acoustics.clip, /^Walk/);
          controls.key(shift, true);
          assert.match(tick(2).acoustics.clip, /^Run/);
          controls.key(shift, false);
          assert.match(tick(2).acoustics.clip, /^Walk/);
          controls.key(key, false);
          assert.equal(tick().acoustics.clip, "IdleC");
        }
    }
  },
);
test(
  "两名骑手在两套飞行骨架上转向及俯冲时，手、脚和骨盆跟随鞍位",
  readyFor(["cloud", "mystic", "yu", "tang"]),
  async () => {
    for (const mount of ["cloud", "mystic"]) {
      const beast = dragon(await loadModel(rigFile(mount)), mount);
      for (const id of ["yu", "tang"]) {
        const scene = new T.Scene(),
          data = await loadModel(rigFile(id));
        const actor = traveller(data, scene, id);
        actor.summon(beast);
        const at = (key) =>
          beast.seat.worldToLocal(
            data.scene
              .getObjectByName(id === "yu" ? "gMan_" + key : "Bip001" + key.replace("_", ""))
              .getWorldPosition(new T.Vector3()),
          );
        for (let i = 0; i < 190; i++) {
          const t = i / 30;
          actor.pose({
            pos: new T.Vector3(-80, 74, -345),
            speed: i < 31 ? 0 : 23,
            t,
            dt: 1 / 30,
            angle: t,
            bank: 0.48 * Math.sin(2 * t),
            phase: 1,
            climb: 14 * Math.sin(t),
            state: "sword",
            forward: 1,
            right: 0,
            ground: 12,
          });
          scene.updateMatrixWorld();
          if (i < 9) continue;
          assert.ok(at("Pelvis").distanceTo(new T.Vector3(0, 0.098, 0)) < 0.002);
          for (const [side, sign] of [
            ["L", 1],
            ["R", -1],
          ]) {
            assert.ok(
              at(side + "_Hand").distanceTo(new T.Vector3(sign * 0.148, 0.209, 0.403)) < 0.015,
            );
            assert.ok(
              at(side + "_Foot").distanceTo(new T.Vector3(sign * 0.327, -0.435, 0.118)) < 0.015,
            );
          }
        }
      }
    }
  },
);
test("各帧率下跳跃保持弧线，落地时按实际地面收脚，屋檐下限制高度", () => {
  for (const hz of [15, 30, 60, 144]) {
    for (const [height, roof] of [
      [0, false],
      [0.32, false],
      [-1, false],
      [0, true],
    ]) {
      const j = jumpMotion();
      j.start();
      let top = 0,
        landTime = 0;
      for (let i = 1; i <= hz * 2 && j.active; i++) {
        const h = i / hz > apex ? height : 0;
        const y = j.step(h, 1 / hz, roof);
        assert.ok(y >= h && Number.isFinite(j.time));
        top = Math.max(top, y);
        if (!landTime && j.time >= touchdown) landTime = i / hz;
      }
      assert.ok(Math.abs(top - (roof ? 0.477 : 1.404)) < 0.02);
      assert.ok(Math.abs(landTime - touchdown) < 0.19);
      assert.equal(j.active, false);
      assert.equal(j.rise, 0);
      assert.equal(j.climb, 0);
    }
  }
});
test("十位角色均蓄力、离地再缓冲，长按和空中连按不能重复起跳", readyFor(roster), async () => {
  const boneNames = {
    riko: ["Head_M", "Ankle_L", "Ankle_R"],
    thunder: ["Head", "Left_ankle", "Right_ankle"],
    yu: ["gMan_Head", "gMan_L_Foot", "gMan_R_Foot"],
    tang: ["Bip001Head", "Bip001LFoot", "Bip001RFoot"],
    cord: ["Bip01_Head", "Bip01_L_Foot", "Bip01_R_Foot"],
  };
  for (const file of roster) {
    const scene = new T.Scene(),
      data = await loadModel(rigFile(file));
    const actor = traveller(data, scene, file === "thunder" ? "keqing" : file);
    const { controls, tick } = walker(actor, scene);
    const [head, ...feet] = (boneNames[file] ?? boneNames.cord).map((n) =>
      data.scene.getObjectByName(n),
    );
    const y = (b) => b.getWorldPosition(new T.Vector3()).y;
    tick(12);
    const rest = y(head),
      ground = controls.position.y;
    controls.key("Space", true);
    assert.equal(tick(4).acoustics.clip, "Jump");
    assert.ok(y(head) < rest - 0.055, file);
    const peak = tick(26);
    assert.ok(peak.altitude > 1.37 && peak.altitude < 1.42);
    assert.ok(peak.acoustics.jumping);
    assert.ok(y(head) > rest + 1.22 && y(head) < rest + 1.55, file);
    assert.ok(
      feet.every((b) => y(b) > ground + 1.3),
      file,
    );
    controls.key("Space", false);
    controls.key("Space", true);
    controls.toggle();
    const contact = tick(26);
    assert.equal(contact.state, "walk");
    assert.equal(contact.acoustics.jumping, false);
    assert.ok(y(head) < rest - 0.07, file);
    assert.equal(controls.position.y, ground);
    assert.equal(tick(30).acoustics.clip, "IdleC");
    controls.key("Space", true);
    assert.equal(tick().altitude, 0);
    controls.key("Space", false);
    controls.key("KeyW", true);
    controls.key("ShiftLeft", true);
    controls.key("Space", true);
    controls.key("Space", false);
    assert.equal(tick(24).acoustics.clip, "Jump");
    assert.match(tick(66).acoustics.clip, /^Run/);
  }
});
test("十套角色播放 24 支舞并恢复原始骨架", readyFor(roster), async () => {
  for (const file of roster) {
    const id = file === "thunder" ? "keqing" : file;
    const body = new T.Group(),
      rig = (await loadModel(rigFile(file))).scene;
    rig.scale.setScalar({ riko: 14, keqing: 1.06, tang: 1.11, yu: 0.93, cord: 0.94 }[id] ?? 1);
    body.add(rig);
    const bones = skeleton(id).map((n) => rig.getObjectByName(n));
    const saved = bones.map((b) => b.quaternion.clone());
    const dance = choreography(rig, body, id);
    for (const song of program) {
      const data = new Int16Array(
        readFileSync("public/assets/festival/" + song.id + ".bin").buffer.slice(0),
      );
      let first,
        delta = 0;
      for (const time of [
        0,
        song.length * 0.33,
        song.accents[0],
        song.length * 0.72,
        song.length - 0.001,
      ]) {
        body.position.setScalar(0);
        dance.sample(song, time, data);
        body.updateMatrixWorld(true);
        assert.ok(bones.every((b) => b.matrixWorld.elements.every(Number.isFinite)));
        assert.ok(Math.abs(body.position.y) < 1.52);
        const hand = bones[17].getWorldPosition(new T.Vector3());
        first ??= hand;
        delta = Math.max(delta, first.distanceTo(hand));
        dance.restore();
        assert.ok(bones.every((b, i) => b.quaternion.equals(saved[i])));
      }
      assert.ok(delta > 0.035, file + " " + song.title);
    }
  }
});

test("新坐骑保持前向，骑手髋部贴鞍，跑动及转弯矩阵有效", async () => {
  for (const [id, key] of Object.entries(fixedMount)) {
    const rig = await loadModel(rigFile(id)),
      mount = carrier(await loadModel(rigFile(key)), key);
    const scene = new T.Scene(),
      actor = traveller(rig, scene, id);
    actor.summon(mount);
    const hip = rig.scene.getObjectByName("Bip01_Pelvis"),
      p = new T.Vector3(),
      q = new T.Vector3();
    for (let i = 0; i < 95; i++) {
      actor.pose({
        pos: new T.Vector3(0, 1, 0),
        ground: 1,
        phase: 1,
        angle: 0,
        bank: i > 48 ? 0.18 : 0,
        speed: i > 24 ? 9 : 0,
        dt: 1 / 30,
        t: i / 30,
        forward: i > 24 ? 1 : 0,
        right: 0,
        climb: 0,
        run: true,
      });
      scene.updateMatrixWorld(true);
      if (mount.seat) {
        const error = hip.getWorldPosition(p).distanceTo(mount.seat.getWorldPosition(q));
        assert.ok(Math.abs(error - 0.098) < 0.018, id + " " + error);
      }
      if (mount.groundMount) {
        const head = mount.root.getObjectByName("Bip01_Head");
        assert.ok(head.getWorldPosition(p).z > q.z + 0.35, id);
      }
      assert.ok(hip.matrixWorld.elements.every(Number.isFinite));
    }
  }
});

test("如意金箍棒连续缩入右耳，收纳后不挂背，结束空手动作后反向回掌", async () => {
  const data = await loadModel(rigFile("wukong")),
    scene = new T.Scene(),
    actor = traveller(data, scene, "wukong");
  const mount = carrier(await loadModel(rigFile("nimbus")), "nimbus");
  actor.summon(mount);
  const joint = scene.getObjectByName("StaffSocket"),
    rod = scene.getObjectByName("Ruyi"),
    ear = scene.getObjectByName("EarRt01Joint");
  function frame(empty) {
    actor.pose({
      pos: new T.Vector3(),
      angle: 0,
      dt: 1 / 60,
      t: 1,
      bank: 0,
      climb: 0,
      ground: 0,
      speed: 0,
      phase: 0,
      clip: empty ? "Pray" : "IdleC",
      forward: 0,
      right: 0,
    });
    scene.updateMatrixWorld(true);
    return rod.scale.y;
  }
  assert.equal(frame(0), 1);
  let s = 1;
  for (let i = 1; i <= 43; i++) {
    const k = frame(1);
    assert.ok(k <= s);
    s = k;
  }
  assert.ok(
    joint.getWorldPosition(new T.Vector3()).distanceTo(ear.getWorldPosition(new T.Vector3())) <
      0.01,
  );
  frame(1);
  assert.equal(joint.visible, false);
  for (let i = 0; i < 44; i++) frame(0);
  assert.equal(joint.visible, true);
  assert.equal(rod.scale.y, 1);
});

test("悟空右手握棒，步行、奔跑、腾云、舞棍和出招时棒轴穿过掌心", async () => {
  const data = await loadModel(rigFile("wukong")),
    scene = new T.Scene(),
    actor = traveller(data, scene, "wukong");
  actor.summon(carrier(await loadModel(rigFile("nimbus")), "nimbus"));
  const hand = scene.getObjectByName("Bip01_R_Hand"),
    index = scene.getObjectByName("index_03_r"),
    rod = scene.getObjectByName("Ruyi");
  for (const clip of ["IdleC", "Walk", "Run", "Jump", "DanceA", "AttackA", "SkillB", "IdleC"]) {
    for (let i = 0; i < 24; i++) {
      const phase = clip === "IdleC" ? i / 23 : 0;
      actor.pose({
        pos: new T.Vector3(25, 4, -16),
        angle: i * 0.1,
        bank: 0.18,
        ground: 0,
        dt: 1 / 30,
        t: i / 30,
        remoteTime: i / 30,
        speed: 12,
        phase,
        clip,
        forward: 1,
        right: 0,
        climb: 0,
      });
      scene.updateMatrixWorld(true);
      const palm = hand.localToWorld(new T.Vector3(-0.061, 0.108, 0));
      assert.ok(scene.getObjectByName("StaffSocket").visible && rod.scale.y === 1);
      assert.ok(rod.getWorldPosition(new T.Vector3()).distanceTo(palm) < 0.0001, clip);
      if (clip !== "DanceA") {
        const shaft = new T.Vector3(0, 1, 0).transformDirection(rod.matrixWorld);
        const axis = new T.Vector3(0, 0, 1).transformDirection(hand.matrixWorld);
        assert.ok(shaft.dot(axis) > 0.9999, clip);
        const knuckle = index.getWorldPosition(new T.Vector3()).sub(palm);
        assert.ok(knuckle.cross(shaft).length() < 0.05, clip);
      }
    }
  }
});

test("筋斗云读取体积云瓣，隐藏代理网格，飞行时增加尾流并在降落后消散", async () => {
  const { root, step } = carrier(await loadModel(rigFile("nimbus")), "nimbus");
  const proxy = root.getObjectByProperty("isMesh", true);
  const cloud = root.getObjectByName("Cumulus");
  const u = cloud.material.uniforms;
  assert.equal(proxy.visible, false);
  assert.ok(JSON.parse(proxy.userData.cloudLobes).length >= 12);
  assert.ok(u.shape.value.isData3DTexture);
  assert.ok(u.shape.value.image.data.includes(255));
  step({ phase: 1, t: 1, dt: 0.1, speed: 0 });
  const still = u.clock.value;
  assert.equal(u.wind.value, 0);
  step({ phase: 1, t: 1.1, dt: 0.1, speed: 18 });
  assert.ok(u.clock.value > still && u.wind.value === 1);
  step({ phase: 0, t: 2, dt: 0.1, speed: 0 });
  assert.equal(root.visible, false);
  assert.equal(u.amount.value, 0);
});
