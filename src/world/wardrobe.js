import * as T from "three";
const { sin, cos } = Math;
const polar = new T.Vector3(),
  axis = new T.Vector3(),
  local = new T.Quaternion(),
  correction = new T.Quaternion();
function spring(s, target, k, dt) {
  // Implicit damped spring. A slow frame cannot inject energy into a strand.
  const damping = 1.55 * Math.sqrt(k);
  s.v = (s.v + dt * k * (target - s.x)) / (1 + dt * damping + dt * dt * k);
  s.x += dt * s.v;
  return s.x;
}
function channel() {
  return { x: 0, v: 0 };
}
export function wardrobe(model, id) {
  const strands = [],
    lids = [],
    mouth = [];
  model.updateMatrixWorld(true);
  const lookup = new Map();
  model.traverse((o) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      o.receiveShadow = true;
      const m = o.material;
      m.side = T.DoubleSide;
      if (m.transparent) {
        m.transparent = false;
        // The s atlas contains zero-alpha skin at the neck. Keep all of its geometry.
        const cutoff =
          id === "tang"
            ? { s: 0, y1: 0.055, y2: 0, Face: 0, Hair1: 0, hair2: 0.19 }[m.name]
            : id === "yu"
              ? { body02: 0.055, cloth03: 0.07, hair: 0.18 }[m.name]
              : undefined;
        m.alphaTest =
          id === "cart" && m.name === "Alpha_D"
            ? 0.035
            : (cutoff ?? (m.name === "Cheek" ? 0.12 : 0.38));
        m.depthWrite = true;
      }
      if (id === "kun" && m.name === "Short_cowboy_boots") m.alphaTest = 0;
      m.roughness = 0.86;
      if (m.map) {
        m.emissiveMap = m.map;
        m.emissive.setScalar(0.21);
      }
      if (id === "riko" && ["riko_skin", "bikini"].includes(m.name)) {
        // Cocoa knit tights under the travel tunic. Bind-space coordinates
        // keep the fabric boundary fixed through flexion and jumping.
        m.customProgramCacheKey = () => "knit";
        m.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "varying float knit;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nknit=1.-smoothstep(.074,.076,position.y);",
            );
          shader.fragmentShader =
            "varying float knit;\n" +
            shader.fragmentShader
              .replace(
                "#include <color_fragment>",
                "#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.067,.041,.045),knit);totalEmissiveRadiance*=1.-knit;",
              )
              .replace(
                "#include <emissivemap_fragment>",
                "#include <emissivemap_fragment>\ntotalEmissiveRadiance*=1.-knit;",
              );
        };
      }
      for (const [name, index] of Object.entries(o.morphTargetDictionary || {})) {
        if (name === "まばたき" || name === "FaceB_Closs") lids.push([o, index]);
        if (["口角上げ", "Face_smile", "FaceB_Smile", "Brow_Smile"].includes(name))
          mouth.push([o, index]);
      }
    }
    if (!o.isBone) return;
    lookup.set(o.name, o);
    const braid = /^辫髮_(\d+)_1_([LR])/.exec(o.name);
    const sleeve = /^Sleeve_(\d+)_1_([LR])/.exec(o.name);
    const skirt = /^裙_(\d+)_(\d+)/.exec(o.name);
    const lock =
      /^(joint\d+$|Bone_(?:[LRFB]_)?Hair|CloudLock|Bone_Hair|Bone00[1-8])/.test(o.name) &&
      !o.name.endsWith("_end");
    const hem =
      (id === "anna" && /^Bone01[0-3]/.test(o.name)) ||
      /^(Skirt|[A-Z]+_skirt_|Bone_(?:[LRFB]_)?Skirt)/.test(o.name);
    if (!braid && !sleeve && !skirt && !lock && !hem) return;
    const kind = sleeve ? "sleeve" : braid || lock ? "hair" : "hem";
    const parent = strands.find((x) => x.b === o.parent);
    const i = parent ? parent.i + 1 : 0;
    const side = Math.sign(o.matrixWorld.elements[12]) || 1;
    const child = o.children.find((c) => c.isBone);
    const dir = child
      ? child.position.clone().normalize()
      : new T.Vector3(0, -1, 0).applyQuaternion(o.getWorldQuaternion(new T.Quaternion()).invert());
    const band = skirt ? +skirt[2] : 0;
    const rest = o.getWorldQuaternion(new T.Quaternion());
    const bend = dir.clone().applyQuaternion(rest);
    strands.push({
      b: o,
      i,
      kind,
      side,
      bind: o.quaternion.clone(),
      dir,
      bend,
      offset: parent ? parent.offset : strands.length * 0.57,
      twist: channel(),
      lift: channel(),
      band,
      back:
        /^Bone_B_/.test(o.name) || id === "anna"
          ? 1
          : skirt
            ? Math.max(0, -cos((band * Math.PI) / 8))
            : o.name.endsWith("c")
              ? 1
              : 0.15,
    });
  });
  const arms = [
    lookup.get("Left_arm") || lookup.get("Shoulder_L"),
    lookup.get("Right_arm") || lookup.get("Shoulder_R"),
  ];
  const spine =
    lookup.get("Spine") ||
    lookup.get("Spine1_M") ||
    lookup.get("Bip01_Spine1") ||
    lookup.get("Bip001Spine1") ||
    lookup.get("gMan_Spine1");
  const wind = channel(),
    turn = channel(),
    vertical = channel(),
    base = new T.Quaternion();
  const world = new T.Quaternion(),
    inverse = new T.Quaternion(),
    q = new T.Quaternion();
  const legs = ["Left_leg", "Right_leg", "Hip_L", "Hip_R"]
    .map((n) => lookup.get(n))
    .filter(Boolean);
  const stride = [0, 0];
  const joint = new T.Vector3();
  return function animate({ dt, t, speed, phase, bank, climb, gesture, lean }) {
    const flow = spring(
      wind,
      Math.min(1, speed / 23) * phase + Math.min(1, speed / 4) * 0.19 * (1 - phase) + phase * 0.24,
      45,
      dt,
    );
    const steer = spring(turn, bank, 50, dt);
    const rise = spring(vertical, climb * 0.028, 42, dt);
    const blink =
      1 - T.MathUtils.smoothstep(Math.abs(((t + sin(t * 0.67) * 0.31) % 4.1) - 2.4), 0.014, 0.138);
    for (const [o, i] of lids) o.morphTargetInfluences[i] = blink;
    for (const [o, i] of mouth)
      o.morphTargetInfluences[i] = gesture === "Bye" || gesture === "Cutepose" ? 0.85 : 0.18;
    for (const s of strands) s.b.quaternion.copy(s.bind);
    model.updateWorldMatrix(true, true);
    model.getWorldQuaternion(base);
    inverse.copy(base).invert();
    if (phase > 0) {
      // Lean from the waist, keeping the boots planted on the deck.
      for (const [index, b] of [spine, ...arms].entries()) {
        if (!b) continue;
        const side = index === 1 ? 1 : -1;
        b.parent.getWorldQuaternion(world);
        local.copy(world).invert().multiply(base);
        axis
          .set(index ? 0.68 : 1, 0, index ? side : 0)
          .normalize()
          .applyQuaternion(local);
        correction.setFromAxisAngle(
          axis,
          index
            ? phase * (0.28 + flow * 0.35 + sin(t * 2 + index) * 0.05 + steer * side * 0.4)
            : lean,
        );
        b.quaternion.premultiply(correction);
        b.updateWorldMatrix(false, true);
      }
    }
    for (let i = 0; i < legs.length; i++) {
      const b = legs[i],
        child = b.children.find((x) => x.isBone);
      if (child)
        stride[i] = joint
          .setFromMatrixPosition(child.matrixWorld)
          .sub(polar.setFromMatrixPosition(b.matrixWorld))
          .normalize()
          .applyQuaternion(inverse).z;
    }
    for (const s of strands) {
      const { b, i, kind, side, offset, back } = s;
      const sleeve = kind === "sleeve",
        hem = kind === "hem";
      const wave = t * 2.7 + flow * 0.45 - i * 0.38 + offset;
      const gust =
        sin(wave) * 0.62 + sin(t * 3.77 - i * 0.22 + offset) * 0.28 + sin(t * 1.1) * 0.35;
      const flex = (0.045 + 0.112 * flow) * gust * (id === "queen" || id === "cart" ? 1.43 : 1);
      const kick = stride[side === 1 ? 0 : 1] || 0;
      let pitch, roll;
      if (sleeve) {
        pitch = 0.32 + flow * 0.75 + flex + rise * 0.32;
        roll = side * (0.22 + flow * 0.18 + 0.07 * sin(wave * 0.8)) + steer * 0.58 + flex;
      } else if (hem) {
        pitch =
          (0.04 + flow * 0.63 + flex) * back +
          Math.max(0, -kick) * back * 0.6 -
          Math.max(0, kick) * (1 - back) * 0.68;
        roll = side * (0.02 + flow * 0.07) + steer * 0.27 + flex * 0.6;
      } else {
        pitch =
          (id === "queen" || id === "cart" ? phase * 0.21 : 0) +
          flow * (id === "riko" ? 0.51 : 0.68) +
          flex +
          rise * 0.39;
        roll = side * (0.04 + flow * 0.24) + steer * 0.72 + flex;
      }
      const k = (hem ? 125 : sleeve ? 78 : 94) / (1 + i * 0.06);
      const x = spring(s.lift, pitch, k, dt),
        z = spring(s.twist, roll, k, dt);
      // Solve the target direction in the current parent frame, from roots
      // toward tips. Each segment keeps its original length and attachment.
      world.setFromRotationMatrix(localRotation(b.parent.matrixWorld));
      local.copy(world).multiply(s.bind);
      if (sleeve) polar.set(sin(z), -cos(x) * cos(z), -sin(x) * cos(z));
      else {
        polar.copy(s.bend);
        polar
          .applyAxisAngle(axis.set(1, 0, 0), x * (hem ? 0.74 : 1))
          .applyAxisAngle(axis.set(0, 0, 1), z);
      }
      polar.applyQuaternion(base).applyQuaternion(q.copy(local).invert()).normalize();
      correction.setFromUnitVectors(s.dir, polar);
      if (!sleeve) correction.slerp(identity, hem ? 0.44 : i === 0 ? 0.88 : 0.36);
      b.quaternion.copy(s.bind).multiply(correction);
      b.updateMatrix();
      b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    }
  };
}
const identity = new T.Quaternion(),
  rotation = new T.Matrix4();
function localRotation(m) {
  return rotation.extractRotation(m);
}
