import { nimbus } from "./nimbus.js";
import * as T from "three";
import { dragon } from "./companions.js";
import { fixedMount } from "./roster.js";

export function carrier(asset, kind) {
  if (kind === "phoenix") return phoenix(asset);
  if (kind === "nimbus") return nimbus(asset.scene);
  if (!Object.values(fixedMount).includes(kind)) return dragon(asset, kind);
  const root = new T.Group(),
    model = asset.scene,
    seat = new T.Group();
  const lion = kind === "lion";
  model.scale.setScalar(lion ? 32 : 39);
  if (!lion) model.scale.x *= 0.86;
  model.rotation.y = Math.PI;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.material.side = T.DoubleSide;
    o.material.alphaTest = 0.23;
    o.material.emissiveMap = o.material.map;
    o.material.emissive.setScalar(0.19);
    o.material.roughness = 0.79;
  });
  root.add(model, seat);
  const saddleOffset = lion
    ? new T.Vector3(0, 0.25, -0.085)
    : kind === "frost"
      ? new T.Vector3(0, 0.391, -0.235)
      : new T.Vector3(0, 0.337, -0.212);
  const anchor = new T.Vector3();
  const joint = model.getObjectByName("Bip01_Spine1");
  const mixer = new T.AnimationMixer(model);
  const clips = {};
  for (const a of asset.animations) {
    if (a.name.includes("|")) continue;
    const first = lion ? 10 : 20;
    const clip = T.AnimationUtils.subclip(a, a.name, first, Math.round(a.duration * 30) + 1, 30);
    clips[a.name] = mixer.clipAction(clip);
  }
  const inv = new T.Matrix4(),
    local = new T.Matrix4(),
    bind = new T.Quaternion(),
    q = new T.Quaternion();
  let action,
    idle = 0;
  function locate() {
    joint.updateWorldMatrix(true, false);
    local.copy(root.matrixWorld).invert().multiply(joint.matrixWorld);
    q.setFromRotationMatrix(inv.extractRotation(local));
    seat.position.setFromMatrixPosition(local);
  }
  clips.Idle.play();
  mixer.update(0);
  locate();
  bind.copy(q).invert();
  const bridle = tack(seat, model, lion);
  action = clips.Idle;
  return {
    kind,
    root,
    seat,
    wing: -1,
    surge: 0,
    groundMount: true,
    step({ dt, phase, bank, speed, run, climb, pos, ground, t }) {
      root.visible = phase > 0.001;
      if (!root.visible) return;
      const moving = speed > 0.65;
      idle = moving ? 0 : idle + dt;
      const airborne = pos.y - ground > 0.4;
      const next = airborne
        ? Math.abs(climb) > 2
          ? clips.Jump
          : clips.Run
        : moving
          ? run || speed > 7
            ? clips.Run
            : speed > 3.4
              ? clips.Trot
              : clips.Walk
          : idle > 9
            ? clips.Rest
            : clips.Idle;
      if (idle > 9 + clips.Rest.getClip().duration) idle = 0;
      if (next !== action) {
        next.reset().play().crossFadeFrom(action, 0.19, false);
        action = next;
      }
      action.timeScale = airborne ? 0.77 : 1;
      mixer.update(dt);
      root.scale.setScalar(Math.max(0.0001, T.MathUtils.smoothstep(phase, 0, 0.62)));
      root.rotation.set(airborne ? -Math.atan(climb * 0.023) : 0, 0, bank * 0.38);
      root.position.y = airborne ? 0.04 * Math.sin(t * 4) : 0;
      locate();
      // Rotate contact with the saddle, then let the upper body absorb the tilt.
      seat.quaternion.copy(q).multiply(bind);
      seat.position.add(anchor.copy(saddleOffset).applyQuaternion(seat.quaternion));
      seat.quaternion.slerp(identity, 0.53);
      bridle();
      this.surge = Math.sin(t * 8) * Math.min(0.035, speed * 0.003);
    },
  };
}
// Anchor the reins to the moving jaw and route both leathers outside the saddle.
function tack(seat, model, lion) {
  const head = model.getObjectByName("Bip01_Head");
  const leather = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 7),
    new T.MeshStandardMaterial({ roughness: 0.59 }),
    64,
  );
  leather.frustumCulled = false;
  seat.add(leather);
  const dummy = new T.Object3D(),
    axis = new T.Vector3(0, 1, 0),
    v = new T.Vector3(),
    color = new T.Color();
  const pt = (...p) => new T.Vector3(...p);
  function bar(a, b, w, c) {
    v.subVectors(b, a);
    dummy.position.lerpVectors(a, b, 0.5);
    dummy.scale.set(w, v.length(), w);
    dummy.quaternion.setFromUnitVectors(axis, v.normalize());
    dummy.updateMatrix();
    leather.setMatrixAt(leather.count, dummy.matrix);
    leather.setColorAt(leather.count++, color.set(c));
  }
  return () => {
    leather.count = 0;
    const jaw = seat.worldToLocal(head.getWorldPosition(new T.Vector3()));
    for (const s of [-1, 1]) {
      const foot = s * (lion ? 0.398 : 0.45),
        y = lion ? -0.577 : -0.59;
      const gold = 0xeab561,
        brown = 0x613723;
      bar(pt(foot, y, 0.214), pt(foot, y, 0.36), 0.022, gold);
      for (const d of [-1, 1]) {
        const z = 0.287 + 0.078 * d;
        bar(pt(foot, y, z), pt(foot + s * 0.038, y + 0.125, 0.29), 0.012, gold);
      }
      bar(pt(foot + s * 0.038, y + 0.125, 0.29), pt(foot + s * 0.018, -0.17, 0.13), 0.019, brown);
      bar(pt(foot + s * 0.018, -0.17, 0.13), pt(0.17 * s, -0.035, 0.085), 0.019, brown);
      const hand = pt(s * 0.135, 0.202, 0.455),
        bit = jaw.clone().add(pt(s * (lion ? 0.29 : 0.235), -0.115, 0.193));
      let a = hand;
      for (let j = 1; j <= 12; j++) {
        const u = j / 12;
        const b = hand.clone().lerp(bit, u);
        b.y -= 0.095 * Math.sin(Math.PI * u);
        b.x += s * 0.13 * Math.sin(Math.PI * u);
        bar(a, b, 0.011, j % 6 ? brown : gold);
        a = b;
      }
      bar(hand, pt(s * 0.124, 0.192, 0.35), 0.018, brown);
      bar(bit, bit.clone().add(pt(0, 0.056, 0.03)), 0.029, gold);
    }
    leather.instanceMatrix.needsUpdate = leather.instanceColor.needsUpdate = true;
  };
}
const identity = new T.Quaternion();
function phoenix(asset) {
  const root = new T.Group(),
    model = asset.scene,
    seat = new T.Group();
  const mixer = new T.AnimationMixer(model);
  let feathers;
  const action = mixer.clipAction(asset.animations[0]).play();
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    feathers = o;
    o.material.emissiveIntensity = 0.5;
    o.material.alphaTest = 0.21;
    o.material.transparent = false;
  });
  model.scale.setScalar(0.86);
  model.position.set(0, -1.1, 0);
  root.add(model, seat);
  return {
    kind: "phoenix",
    root,
    seat,
    surge: 0,
    wing: 0,
    step({ phase, bank, dt, speed, climb }) {
      root.visible = phase > 0.001;
      if (!root.visible) return;
      action.timeScale = 0.86 + Math.min(0.42, speed * 0.018);
      mixer.update(dt);
      const k = (action.time / action.getClip().duration) * Math.PI * 2;
      this.wing = Math.sin(k);
      this.surge = Math.cos(k) * 0.03;
      root.scale.setScalar(Math.max(0.0001, T.MathUtils.smoothstep(phase, 0, 0.62)));
      root.rotation.set(-Math.atan(climb * 0.018), 0, bank * 0.4);
      root.position.y = 0.08 * Math.sin(k);
      // Follow the dorsal surface of the supplied Alembic morph in mount space.
      feathers.updateWorldMatrix(true, false);
      feathers.getVertexPosition(805, seat.position).applyMatrix4(feathers.matrixWorld);
      root.worldToLocal(seat.position);
      seat.position.x = 0;
      seat.position.y += 0.025;
    },
  };
}
