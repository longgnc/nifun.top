import * as T from "three";

const { damp, clamp, smoothstep } = T.MathUtils;
const V = T.Vector3,
  Q = T.Quaternion;

// Solve in the rider's own unscaled metre frame. Both rigs export different
// bone axes and different root scales, so do not set local Euler angles.
export function ridingPose(body, rig, id) {
  const bone = (suffix) =>
    rig.getObjectByName(
      id === "tang"
        ? "Bip001" + suffix.replace("_", "")
        : (id === "yu" ? "gMan_" : "Bip01_") + suffix,
    );
  const pelvis = bone("Pelvis"),
    spine = bone("Spine1"),
    neck = bone("Neck");
  const chains = [];
  for (const side of [-1, 1]) {
    const limbs = ["Thigh", "Calf", "Foot", "Toe0", "UpperArm", "Forearm", "Hand", "Finger2"].map(
      (name) => bone((side > 0 ? "L_" : "R_") + name),
    );
    limbs[7] ??= bone((side > 0 ? "L_" : "R_") + "Finger1");
    chains.push({ side, limbs, wrist: limbs[6].quaternion.clone() });
  }
  const inverse = new T.Matrix4(),
    frame = new Q(),
    local = new Q(),
    swing = new Q(),
    rot = new Q();
  const point = (b) => new V().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inverse);
  const hip = new V(),
    origin = new V(),
    seatRot = new Q();
  let amount = 0,
    flex = 0,
    bend = 0;
  function rotate(b, q) {
    b.parent.getWorldQuaternion(local).invert().multiply(frame);
    rot.copy(local).multiply(q).multiply(local.invert());
    b.quaternion.premultiply(rot).normalize();
    b.updateWorldMatrix(false, true);
  }
  function aim(b, end, direction) {
    const current = point(end).sub(point(b)).normalize();
    swing.setFromUnitVectors(current, direction.normalize());
    swing.slerp(identity, 1 - amount);
    rotate(b, swing);
  }
  const identity = new Q();
  function solve(a, b, c, target, pole) {
    const start = point(a),
      joint = point(b),
      end = point(c);
    const l1 = start.distanceTo(joint),
      l2 = joint.distanceTo(end);
    const dir = target.clone().sub(start);
    const d = clamp(dir.length(), Math.abs(l1 - l2) + 0.001, l1 + l2 - 0.001);
    dir.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const height = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    pole.addScaledVector(dir, -dir.dot(pole)).normalize();
    aim(a, b, dir.multiplyScalar(along).addScaledVector(pole, height));
    aim(b, c, target.sub(point(b)));
  }
  return function ride(beast, { dt, bank, phase }) {
    amount = smoothstep(phase, 0.29, 0.84);
    for (const { limbs, wrist } of chains) limbs[6].quaternion.copy(wrist);
    if (!amount) {
      flex = bend = 0;
      return;
    }
    body.updateWorldMatrix(true, true);
    body.getWorldQuaternion(frame);
    inverse.copy(body.matrixWorld).invert();
    hip.copy(point(pelvis));
    // Hip contact is rigid. Above it, the rider absorbs the stroke and the
    // delayed component of each bank through her spine, elbows and neck.
    const pitch = beast.root.rotation.x;
    flex = damp(flex, pitch * 0.45 + beast.surge, 7, dt);
    bend = damp(bend, bank, 5, dt);
    const forward = 0.17 + clamp(flex - pitch * 0.43, -0.09, 0.16);
    rotate(
      spine,
      swing.setFromEuler(new T.Euler(amount * forward, 0, -amount * (bend * 0.26 + bank * 0.17))),
    );
    rotate(
      neck,
      swing.setFromEuler(
        new T.Euler(-amount * (forward + 0.11 + pitch * 0.22), 0, -amount * bank * 0.16),
      ),
    );
    for (const {
      side: s,
      limbs: [thigh, calf, foot, toe, arm, elbow, hand, finger],
    } of chains) {
      const at = (x, y, z) => hip.clone().add(new V(x * s, y - 0.098, z));
      solve(
        thigh,
        calf,
        foot,
        beast.groundMount
          ? at(beast.kind === "lion" ? 0.398 : 0.45, beast.kind === "lion" ? -0.485 : -0.5, 0.195)
          : at(beast.kind === "phoenix" ? 0.41 : 0.327, -0.435, 0.118),
        beast.groundMount
          ? new V((beast.kind === "lion" ? 0.78 : 1.32) * s, 0.08, 1)
          : new V(0.32 * s, 0, 1),
      );
      aim(foot, toe, new V(0.06 * s, -0.29, 1));
      solve(arm, elbow, hand, at(0.148, 0.209, 0.403), new V(0.82 * s, -0.78, -0.4));
      if (finger) aim(hand, finger, new V(-0.19 * s, -0.21, 1));
    }
    const { seat, root } = beast;
    seatRot.copy(root.quaternion).multiply(seat.quaternion);
    origin
      .copy(seat.position)
      .multiplyScalar(root.scale.x)
      .applyQuaternion(root.quaternion)
      .add(root.position);
    origin.add(
      hip
        .negate()
        .add(new V(0, 0.098, 0))
        .applyQuaternion(seatRot),
    );
    body.position.lerp(origin, amount);
    body.quaternion.slerp(seatRot, amount);
  };
}
