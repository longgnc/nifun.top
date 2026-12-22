import * as T from "three";
import { program } from "./festival.js";
const cache = new Map();
const stride = 80;
export function motion(song) {
  if (!song) return;
  const entry = cache.get(song.clip);
  if (entry && (entry.frames || entry.retry > performance.now())) return entry.frames;
  const pending = { retry: performance.now() + 12000 };
  cache.set(song.clip, pending);
  fetch("/assets/festival/" + song.id + ".bin")
    .then((r) => r.arrayBuffer())
    .then((buf) => {
      if (
        buf.byteLength % (stride * 2) ||
        Math.abs(buf.byteLength / (stride * 2) - song.duration * 30) > 1.1
      )
        throw Error("motion size");
      pending.frames = new Int16Array(buf);
    })
    .catch(() => {
      pending.retry = performance.now() + 6000;
    });
}
export function skeleton(id) {
  if (id === "riko")
    return "Root_M Hip_L Hip_R Knee_L Knee_R Ankle_L Ankle_R Spine1_M Chest_M Neck_M Head_M Scapula_L Scapula_R Shoulder_L Shoulder_R Elbow_L Elbow_R Wrist_L Wrist_R".split(
      " ",
    );
  if (id === "keqing")
    return "Hips Left_leg Right_leg Left_knee Right_knee Left_ankle Right_ankle Spine Chest Neck Head Left_shoulder Right_shoulder Left_arm Right_arm Left_elbow Right_elbow Left_wrist Right_wrist".split(
      " ",
    );
  return "Pelvis L_Thigh R_Thigh L_Calf R_Calf L_Foot R_Foot Spine Spine1 Neck Head L_Clavicle R_Clavicle L_UpperArm R_UpperArm L_Forearm R_Forearm L_Hand R_Hand"
    .split(" ")
    .map((n) =>
      id === "tang" ? "Bip001" + n.replaceAll("_", "") : (id === "yu" ? "gMan_" : "Bip01_") + n,
    );
}
// Unity supplies world-space motion relative to a T-pose. Each avatar has
// independent bone axes, proportions and extra spine or twist joints.
export function choreography(rig, body, id) {
  rig.updateWorldMatrix(true, true);
  const bones = skeleton(id).map((n) => rig.getObjectByName(n));
  const positions = bones.map((b) => b.getWorldPosition(new T.Vector3()));
  const nodes = new Set();
  for (let b of bones)
    while (b !== body) {
      nodes.add(b);
      b = b.parent;
    }
  const reset = [...nodes].map((b) => ({
    b,
    pos: b.position.clone(),
    q: b.quaternion.clone(),
    saved: b.quaternion.clone(),
    p: b.position.clone(),
  }));
  const rest = bones.map((b) => b.getWorldQuaternion(new T.Quaternion()));
  const axis = new T.Vector3(),
    dir = new T.Vector3();
  for (const i of [1, 2, 3, 4, 13, 14, 15, 16]) {
    dir.subVectors(positions[i + 2], positions[i]).normalize();
    if (i < 5) axis.set(0, -1, 0);
    else axis.set(i % 2 ? 1 : -1, 0, 0);
    const correct = new T.Quaternion().setFromUnitVectors(dir, axis);
    rest[i].premultiply(correct);
    if (i >= 15) rest[i + 2].premultiply(correct);
  }
  const q = new T.Quaternion(),
    other = new T.Quaternion(),
    base = new T.Quaternion(),
    parent = new T.Quaternion();
  const read = (a, i, r) => r.set(a[i], a[i + 1], a[i + 2], a[i + 3]).normalize();
  let dirty = false;
  function restore() {
    if (!dirty) return;
    for (const { b, saved, p } of reset) {
      b.quaternion.copy(saved);
      b.position.copy(p);
    }
    dirty = false;
  }
  function sample(song, time, data = motion(song)) {
    if (!data) return;
    for (const { b, pos, q, saved, p } of reset) {
      saved.copy(b.quaternion);
      p.copy(b.position);
      b.quaternion.copy(q);
      b.position.copy(pos);
    }
    dirty = true;
    const count = data.length / stride,
      f = Math.min(count - 1, Math.max(0, ((song.start + time) * count) / song.duration)),
      a = Math.floor(f) * stride,
      b = Math.min(count - 1, Math.floor(f) + 1) * stride,
      mix = f % 1;
    const value = (i) => T.MathUtils.lerp(data[a + i], data[b + i], mix) / 8192;
    body.getWorldQuaternion(base);
    // Some rigs parent the thighs to Spine instead of Pelvis.
    for (const i of [0, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 1, 2, 3, 4, 5, 6]) {
      const k = 4 + 4 * i;
      read(data, a + k, q)
        .slerp(read(data, b + k, other), mix)
        .multiply(rest[i]);
      bones[i].parent.getWorldQuaternion(parent);
      bones[i].quaternion.copy(parent).invert().multiply(base).multiply(q);
    }
    const floor =
      Math.min(...[5, 6].map((i) => bones[i].getWorldPosition(axis).y - positions[i].y)) -
      body.matrixWorld.elements[13];
    body.position.set(value(0) * 0.94, value(3) * 0.9 - floor, value(2) * 0.86);
  }
  return { restore, sample };
}
export const danceByClip = new Map(program.map((d) => [d.clip, d]));
