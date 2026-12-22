import * as T from "three";

// Time is shared by the local simulation and the remote pose packet (seconds).
export const takeoff = 0.115;
export const gravity = 19.5;
const launchSpeed = 7.4;
export const apex = takeoff + launchSpeed / gravity,
  touchdown = 2 * apex - takeoff,
  recovery = 0.19;
const { smoothstep, lerp, clamp } = T.MathUtils;

export function jumpMotion() {
  let elapsed = -1,
    origin = 0,
    scale = 1,
    landed = false;
  return {
    get active() {
      return elapsed >= 0;
    },
    get time() {
      if (landed || elapsed <= apex) return elapsed;
      // Match leg extension to the remaining drop, including sloping landings.
      const down = -this.climb;
      const remaining =
        (2 * this.rise) / (Math.sqrt(down * down + 2 * gravity * scale * this.rise) + down);
      return Math.max(apex, touchdown - remaining);
    },
    rise: 0,
    climb: 0,
    start() {
      if (elapsed < 0) elapsed = 0;
    },
    reset() {
      elapsed = -1;
      landed = false;
      this.rise = this.climb = 0;
    },
    step(h, dt, underRoof) {
      const before = elapsed;
      elapsed += dt;
      if (before < takeoff) {
        origin = h;
        scale = underRoof ? 0.34 : 1;
        if (elapsed < takeoff) return h;
      }
      if (!landed) {
        const air = elapsed - takeoff;
        const next = origin + scale * air * (launchSpeed - 0.5 * gravity * air);
        this.climb = scale * (launchSpeed - gravity * air);
        if (next > h || air === 0) {
          this.rise = next - h;
          return next;
        }
        landed = true;
        elapsed = touchdown;
        this.climb = this.rise = 0;
      }
      if (elapsed >= touchdown + recovery) this.reset();
      return h;
    },
  };
}

// Riko has a complete jump. The other four clips stop in mid-air, so extend
// the leading leg again before contact instead of holding the last frame.
export function jumpSample(id, time) {
  if (id === "riko") {
    if (time < takeoff) return (0.184 * time) / takeoff;
    if (time < touchdown) return lerp(0.184, 0.604, (time - takeoff) / (touchdown - takeoff));
    return lerp(0.604, 1, clamp((time - touchdown) / recovery, 0, 1));
  }
  return (
    0.83 *
    smoothstep(time, takeoff - 0.015, apex + 0.055) *
    (1 - smoothstep(time, apex + 0.117, touchdown))
  );
}

export function jumpPose(rig, body, id) {
  if (id === "riko") {
    const hip = rig.getObjectByName("Root_M");
    return (time) => {
      if (time < 0) return;
      hip.updateWorldMatrix(true, false);
      // Retain the native crouch, subtract only the upward root motion.
      body.position.y -= Math.max(
        0,
        hip.matrixWorld.elements[13] - body.matrixWorld.elements[13] - 0.94,
      );
    };
  }
  const names = {
    keqing: ["Left_leg", "Left_knee", "Left_ankle", "Spine", "Left_arm"],
    tang: ["Bip001LThigh", "Bip001LCalf", "Bip001LFoot", "Bip001Spine1", "Bip001LUpperArm"],
    yu: ["gMan_L_Thigh", "gMan_L_Calf", "gMan_L_Foot", "gMan_Spine1", "gMan_L_UpperArm"],
    cord: ["Bip01_L_Thigh", "Bip01_L_Calf", "Bip01_L_Foot", "Bip01_Spine1", "Bip01_L_UpperArm"],
  }[id] ?? ["Bip01_L_Thigh", "Bip01_L_Calf", "Bip01_L_Foot", "Bip01_Spine1", "Bip01_L_UpperArm"];
  const chain = names.slice(0, 3);
  const mirror = (n) => n.replace("Left", "Right").replace("L", "R");
  const joints = [...chain, ...chain.map(mirror), names[3], names[4], mirror(names[4])].map((n) =>
    rig.getObjectByName(n),
  );
  const axis = new T.Vector3(),
    rotation = new T.Quaternion(),
    parent = new T.Quaternion(),
    base = new T.Quaternion();
  const angles = [-0.56, 1.08, -0.52, -0.56, 1.08, -0.52, 0.32, 0, 0];
  // Lift one knee and trail the opposite foot. Counter-swing the arms.
  const airAngles = [
    [-0.22, 0, 0.115],
    [0.32, 0, 0],
    [-0.08, 0, 0],
    [0.08, 0, -0.105],
    [0.24, 0, 0],
    [-0.15, 0, 0],
    [0.1, 0, 0],
    [0, 0.27, -0.62],
    [0, 0.62, 0.37],
  ];
  const saved = joints.map(() => new T.Quaternion());
  let bent = false;
  function restore() {
    if (!bent) return;
    for (let i = 0; i < joints.length; i++) joints[i].quaternion.copy(saved[i]);
    bent = false;
  }
  function bend(time) {
    if (time < 0) return;
    const flex =
      time < takeoff
        ? 0.88 * Math.sin((Math.PI * time) / takeoff)
        : smoothstep(time, touchdown - 0.025, touchdown + 0.058) *
          (1 - smoothstep(time, touchdown + 0.058, touchdown + recovery));
    const tuck =
      smoothstep(time, takeoff + 0.01, apex - 0.055) *
      (1 - smoothstep(time, apex + 0.08, touchdown - 0.025));
    // Wukong extends from a deep crouch. Keep his crown on the same arc as the pelvis.
    if (id === "wukong") body.position.y -= 0.175 * tuck;
    if (flex < 0.001 && tuck < 0.001) return;
    body.updateWorldMatrix(true, true);
    body.getWorldQuaternion(base);
    const soles = () =>
      Math.min(joints[2].matrixWorld.elements[13], joints[5].matrixWorld.elements[13]);
    const y = flex ? soles() : 0;
    // Apply rotations in character space, independent of each rig's bone axes.
    for (let i = 0; i < joints.length; i++) {
      const b = joints[i];
      saved[i].copy(b.quaternion);
      axis.fromArray(airAngles[i]).multiplyScalar(tuck);
      axis.x += angles[i] * flex;
      const angle = axis.length();
      if (!angle) continue;
      b.parent.getWorldQuaternion(parent).invert().multiply(base);
      axis.normalize().applyQuaternion(parent);
      b.quaternion.premultiply(rotation.setFromAxisAngle(axis, angle));
      b.updateWorldMatrix(false, true);
    }
    if (flex) body.position.y += y - soles();
    bent = true;
  }
  bend.restore = restore;
  return bend;
}
