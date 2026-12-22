import * as T from "three";

// Rigid props keep the original vertices, with a separate pivot for stowing.
export function equipment(rig, body, id) {
  if (!["queen", "anna", "wukong"].includes(id)) return;
  const bow = id === "anna",
    staff = id === "wukong";
  const prop = new T.Group(),
    attach = new T.Group();
  if (staff) {
    for (const [r, h, y, c] of [
      [0.022, 1.94, 0, 0x712821],
      ...[1, -1].flatMap((s) => [
        [0.029, 0.34, 0.87 * s, 0xe5af59],
        [0.034, 0.032, 0.69 * s, 0xffdf86],
        [0.034, 0.045, 1.04 * s, 0xffdf86],
        [0.03, 0.014, 0.77 * s, 0x973618],
        [0.03, 0.014, 0.82 * s, 0x973618],
        [0.03, 0.014, 0.96 * s, 0x973618],
      ]),
    ]) {
      const m = new T.Mesh(
        new T.CylinderGeometry(r, r, h, 12),
        new T.MeshStandardMaterial({ color: c, metalness: 0.47, roughness: 0.34 }),
      );
      m.position.y = y;
      prop.add(m);
    }
  } else {
    const source = rig.getObjectByName(bow ? "BowHandle" : "MB109_J01_01_Shield");
    if (!source) return;
    source.visible = false;
    const raw = new T.Group();
    source.traverse((o) => {
      if (o.isMesh) raw.add(new T.Mesh(o.geometry, o.material));
    });
    raw.position.copy(new T.Box3().setFromObject(raw).getCenter(new T.Vector3())).negate();
    const pivot = new T.Group();
    pivot.add(raw);
    pivot.quaternion.set(-0.5, -0.5, -0.5, 0.5);
    prop.add(pivot);
    prop.scale.setScalar(bow ? 0.82 : 1);
  }
  body.add(attach);
  attach.add(prop);
  if (staff) return staffMotion(rig, body, attach, prop);
  const spine = rig.getObjectByName("Bip01_Spine1"),
    wrist = rig.getObjectByName("Bip01_L_Hand");
  const inverse = new T.Matrix4(),
    local = new T.Matrix4(),
    q = new T.Quaternion();
  function follow(b) {
    b.updateWorldMatrix(true, false);
    local.copy(body.matrixWorld).invert().multiply(b.matrixWorld);
    attach.position.setFromMatrixPosition(local);
    attach.quaternion.setFromRotationMatrix(inverse.extractRotation(local));
  }
  follow(spine);
  q.copy(attach.quaternion).invert();
  return (phase, clip, time, dance) => {
    attach.visible = !dance;
    if (!attach.visible) return;
    const inHand = !phase && /^(Attack|Skill|Cast)/.test(clip);
    follow(inHand ? wrist : spine);
    if (inHand) {
      attach.quaternion.identity();
      prop.position.set(0.095, 0, 0.082);
      prop.rotation.set(-0.1, 0, -0.18);
    } else {
      attach.quaternion.multiply(q);
      prop.position.set(bow ? 0.025 : 0, bow ? 0.04 : 0.02, bow ? -0.255 : -0.29);
      prop.rotation.set(0.14, 0, bow ? -0.66 : 0.08);
    }
  };
}

// Wukong's hand is authored in rig units (0.78 m per unit). +Z runs from
// the little finger towards the index finger, along the shaft in a closed fist.
function staffGrip(rig, hand) {
  const joints = [];
  const y = new T.Vector3(0, 1, 0);
  function pose(bone, closed) {
    joints.push({ bone, closed, saved: bone.quaternion.clone() });
  }
  for (const [name, curl] of [
    ["index", [1.06, 1.18, 0.94]],
    ["middle", [1.16, 1.13, 0.94]],
    ["ring", [1.14, 1.19, 0.94]],
    ["pinky", [1.06, 1.07, 0.98]],
  ]) {
    curl.forEach((angle, i) => {
      const bone = rig.getObjectByName(
        name === "middle" && !i ? "Bip01_R_Finger2" : name + "_0" + (i + 1) + "_r",
      );
      const closed = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), angle);
      pose(bone, closed);
    });
  }
  // Oppose the thumb across the index finger, preserving axial twist.
  const parent = new T.Quaternion();
  [
    [-0.041, 0.025, 0.021],
    [-0.023, 0.044, -0.025],
    [0.006, 0.02, -0.039],
  ].forEach((dir, i) => {
    const bone = rig.getObjectByName("thumb_0" + (i + 1) + "_r");
    const target = new T.Vector3(...dir).normalize().applyQuaternion(parent.clone().invert());
    const closed = new T.Quaternion()
      .setFromUnitVectors(y.clone().applyQuaternion(bone.quaternion), target)
      .multiply(bone.quaternion);
    pose(bone, closed);
    parent.multiply(closed);
  });
  const wrist = hand.quaternion.clone();
  let posed = false;
  return {
    restore() {
      if (!posed) return;
      hand.quaternion.copy(wrist);
      for (const j of joints) j.bone.quaternion.copy(j.saved);
      posed = false;
    },
    close(amount, turn) {
      wrist.copy(hand.quaternion);
      hand.quaternion.multiply(turn);
      for (const j of joints) {
        j.saved.copy(j.bone.quaternion);
        j.bone.quaternion.slerp(j.closed, amount);
      }
      posed = true;
    },
  };
}

function staffMotion(rig, body, anchor, staff) {
  const rotation = new T.Matrix4();
  const ear = rig.getObjectByName("EarRt01Joint"),
    hand = rig.getObjectByName("Bip01_R_Hand");
  const from = new T.Vector3(),
    to = new T.Vector3(),
    palm = new T.Vector3(-0.061, 0.108, 0),
    local = new T.Matrix4(),
    q = new T.Quaternion(),
    turn = new T.Quaternion(),
    grip = staffGrip(rig, hand),
    along = new T.Vector3(0, 0, 1),
    aim = new T.Vector3(),
    shaft = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2),
    needle = new T.Quaternion().setFromEuler(new T.Euler(0.06, 0, -1.46)),
    twirl = new T.Quaternion(),
    spin = new T.Vector3(1, 0, 0);
  const spark = new T.Mesh(
    new T.IcosahedronGeometry(0.038, 1),
    new T.MeshBasicMaterial({
      color: 0xffd96c,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  anchor.name = "StaffSocket";
  staff.name = "Ruyi";
  anchor.add(spark);
  let state = 0;
  let relaxed = 1;
  function update(_phase, clip, time, dance, dt) {
    const hidden = !!dance || /^(Bye|Pray|Cry|Shy|SitA|DanceB|Cutepose|Angpose)$/.test(clip);
    state = T.MathUtils.clamp(state + ((hidden ? 1 : -1) * dt) / 0.72, 0, 1);
    anchor.visible = state < 1;
    if (!anchor.visible) return;
    const u = T.MathUtils.smoothstep(state, 0.12, 1),
      shrink = T.MathUtils.smoothstep(state, 0, 0.86);
    const size = (1 - 0.965 * shrink) * (1 - T.MathUtils.smoothstep(state, 0.86, 1));
    const hold = 1 - T.MathUtils.smoothstep(state, 0, 0.23);
    // Keep the rear tip clear of the hip during locomotion. Turn the wrist
    // with the pole so the grip remains rigid even during clip transitions.
    hand.updateWorldMatrix(true, false);
    local.copy(body.matrixWorld).invert().multiply(hand.matrixWorld);
    q.setFromRotationMatrix(rotation.extractRotation(local));
    relaxed = T.MathUtils.damp(relaxed, /^(IdleC|Walk|Run|Jump|Ride)/.test(clip) ? 1 : 0, 16, dt);
    aim.set(-0.085, -0.47, 0.88).normalize().applyQuaternion(q.invert());
    turn.identity().slerp(twirl.setFromUnitVectors(along, aim), hold * relaxed * 0.86);
    grip.close(hold, turn);
    hand.updateWorldMatrix(true, false);
    local.copy(body.matrixWorld).invert().multiply(hand.matrixWorld);
    from.copy(palm).applyMatrix4(local);
    q.setFromRotationMatrix(rotation.extractRotation(local));
    if (clip === "DanceA") q.multiply(twirl.setFromAxisAngle(spin, time * 7));
    q.multiply(shaft);
    body.worldToLocal(ear.getWorldPosition(to));
    anchor.position.lerpVectors(from, to, u);
    const curve = Math.sin(Math.PI * u);
    anchor.position.x -= curve * 0.285;
    anchor.position.y += 0.18 * curve;
    anchor.position.z += 0.115 * curve;
    staff.scale.set(Math.sqrt(size), size, Math.sqrt(size));
    staff.quaternion.copy(q).slerp(needle, u);
    spark.visible = state > 0;
    spark.material.opacity = Math.sin(Math.PI * state);
    spark.scale.setScalar(0.55 + 1.18 * shrink);
  }
  update.restore = grip.restore;
  return update;
}
