import { additions } from "./roster.js";
import { saddle } from "./saddle.js";
import * as T from "three";
export const names = {
  riko: "梨子",
  keqing: "刻晴",
  cord: "柯黛莉娅",
  tang: "沈绯衣",
  yu: "玉玲珑",
  ...additions,
};
export const isRider = (id) => id === "yu" || id === "tang";
export const dragons = { mystic: "魔龙", cloud: "白龙" };
export function dragon(asset, kind) {
  const root = new T.Group(),
    model = asset.scene,
    mixer = new T.AnimationMixer(model);
  const white = kind === "cloud";
  const scale = white ? 2.18 : 0.83;
  model.scale.setScalar(scale);
  model.rotation.y = white ? Math.PI : 0;
  model.position.set(0, white ? -0.19 : -3.31 * scale, white ? 0 : 0.62 * scale);
  const riderPoint = { value: new T.Vector3() };
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    o.receiveShadow = true;
    const m = o.material;
    m.side = T.DoubleSide;
    m.roughness = 0.51;
    m.metalness = 0.09;
    if (!white) {
      m.transparent = false;
      m.alphaTest = 0.31;
      m.depthWrite = true;
      m.emissiveIntensity = 0.72;
      // Preserve the supplied scale/feather detail, shifting the membrane and
      // plated ridges into the turquoise and amber palette of the flight.
      const sail = m.name.includes("_1_mi");
      const feather = sail || m.name.includes("_2_mi");
      m.customProgramCacheKey = () =>
        sail ? "sun-sail" : feather ? "jade-feathers" : "jade-scale";
      m.onBeforeCompile = (shader) => {
        // Only dissolve feathers passing *between* a close camera and the
        // rider. Keep distant wings, the torso and the far side fully solid.
        if (feather) {
          shader.uniforms.riderPoint = riderPoint;
          shader.fragmentShader =
            "uniform vec3 riderPoint;\n" +
            shader.fragmentShader.replace(
              "#include <clipping_planes_fragment>",
              `
          #include <clipping_planes_fragment>
          vec3 seatEye = -(viewMatrix*vec4(riderPoint,1.)).xyz;
          float gap=seatEye.z-vViewPosition.z;
          if(gap>.17 && seatEye.z<8.0){
            float nearWing=smoothstep(.17,.31,gap)*(1.-smoothstep(5.3,8.,seatEye.z));
            float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
            if(grain<nearWing)discard;
          }
          `,
            );
        }
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
      #include <map_fragment>
      vec3 dye=diffuseColor.rgb;
      float lum=dot(dye,vec3(.25,.54,.21));
      float stripe=smoothstep(.015,.14,dye.b-dye.r);
      vec3 jade=vec3(.022,.395,.52)*(.24+1.83*lum+.49*dye.b);
      vec3 amber=vec3(1.13,.52,.093)*(.16+1.82*lum+.36*dye.b);
      diffuseColor.rgb=mix(dye,mix(jade,amber,${sail ? "smoothstep(.105,.31,lum+.083*stripe)" : "smoothstep(.46,.72,lum)"}),.92);
     `,
        );
      };
    } else {
      m.emissiveMap = m.map;
      m.emissive.setScalar(0.16);
    }
  });
  root.add(model);
  const seat = saddle(white);
  root.add(seat);
  const tail = Array.from({ length: 11 }, (_, i) => model.getObjectByName("tail" + i));
  const neck = model.getObjectByName("neck"),
    head = model.getObjectByName("face");
  const wings = [-1, 1].flatMap((side) =>
    ["wing", "fin"].map((label) => model.getObjectByName(label + side + "_0")),
  );
  const clips = Object.fromEntries(asset.animations.map((a) => [a.name, mixer.clipAction(a)]));
  const joint = model.getObjectByName("biped_bone130");
  const bind = new T.Matrix4(),
    delta = new T.Matrix4(),
    relative = new T.Matrix4(),
    seatTarget = new T.Quaternion();
  function anchor() {
    joint.updateWorldMatrix(true, false);
    relative.copy(root.matrixWorld).invert().multiply(joint.matrixWorld);
  }
  if (white) {
    clips.hover.play();
    mixer.update(0);
    anchor();
    bind.copy(relative).invert();
    clips.hover.stop();
  }
  const { damp, clamp, smoothstep } = T.MathUtils;
  const { sin, PI } = Math;
  let wing = -1,
    playing,
    beat = 0,
    bob = 0,
    surge = 0,
    torso = 0,
    lag = 0,
    pitch = 0,
    roll = 0,
    gliding = 0;
  const wave = new Float32Array(tail.length);
  function step({ climb, bank, dt, speed, forward, phase, t, state }) {
    if (phase <= 0.001) {
      root.visible = false;
      return;
    }
    const rise = clamp(climb / 16, -1, 1),
      fast = smoothstep(speed, 4, 34);
    gliding = damp(
      gliding,
      climb < -3 ? 1 : smoothstep(speed, 13, 34) * (1 - smoothstep(climb, 1, 6)),
      3,
      dt,
    );
    torso = damp(torso, bank, 7, dt);
    lag = damp(lag, torso, 3.1, dt);
    const turning =
      Math.abs(torso) > (playing === clips.left || playing === clips.right ? 0.115 : 0.225);
    const tag =
      state === "launch"
        ? "takeoff"
        : forward < 0
          ? "back"
          : speed < 1
            ? "hover"
            : turning
              ? torso > 0
                ? "left"
                : "right"
              : gliding > 0.77
                ? "glide"
                : "fly";
    const next = white ? clips[tag] : clips.Animation;
    if (next !== playing) {
      const cycle = playing ? playing.time / playing.getClip().duration : 0;
      next.reset().setEffectiveWeight(1).play();
      if (tag === "takeoff" && white) {
        next.setLoop(T.LoopOnce, 1);
        next.clampWhenFinished = true;
      } else if (playing && playing !== clips.takeoff) next.time = cycle * next.getClip().duration;
      if (playing) {
        playing.fadeOut(0.42);
        next.fadeIn(0.42);
      }
      playing = next;
    }
    if (white) next.timeScale = tag === "takeoff" ? 1.08 : 1 + 0.11 * fast;
    else {
      // Glide in and out of a real stroke, retaining a shallow beat at speed.
      const active = clamp(
        1 - 0.88 * gliding + 0.16 * sin(t * 1.8) + 0.55 * Math.abs(torso),
        0.12,
        1,
      );
      beat +=
        dt *
        (0.91 + 0.35 * Math.max(0, rise) + 0.13 * fast - 0.21 * gliding + 0.072 * sin(t * 1.91));
      next.timeScale = 0;
      next.time = beat % next.getClip().duration;
      next.setEffectiveWeight(damp(next.weight, active, 4, dt));
    }
    mixer.update(dt);
    wing = white || next.weight < 0.26 ? -1 : next.time / next.getClip().duration;
    const stroke = white
      ? sin(t * 3.55)
      : sin((2 * PI * next.time) / next.getClip().duration - 0.64) * next.weight;
    if (!white) {
      neck.rotateZ(-torso * 0.51);
      head.rotateZ(-torso * 0.26);
      neck.rotateX(0.08 * rise + stroke * 0.04);
      for (const b of wings) if (b) b.rotateY(-torso * 0.25);
      for (let i = 0; i < tail.length; i++) {
        wave[i] = damp(wave[i], i ? wave[i - 1] : torso, 10, dt);
        tail[i].rotateZ(
          (wave[i] - torso * 0.19) * 0.24 + 0.046 * sin(t * 3.3 - 0.48 * i) * (1 - next.weight),
        );
        tail[i].rotateX(0.034 * sin(t * 3.46 - 0.58 * i) + rise * 0.017);
      }
    }
    const lift = smoothstep(phase, 0, 0.64);
    root.visible = true;
    root.scale.setScalar(lift);
    pitch = damp(
      pitch,
      -Math.atan2(climb, Math.max(13, Math.sqrt(Math.max(0, speed * speed - climb * climb)))) *
        0.69,
      4,
      dt,
    );
    roll = damp(roll, torso * (white ? 0.24 : 0.71), 6, dt);
    surge = damp(surge, 0.069 * stroke + 0.24 * (bank - lag), 9, dt);
    bob = damp(bob, 0.094 * stroke + 0.035 * sin(t * 2.16), 7, dt);
    root.rotation.set(
      pitch + 0.047 * stroke,
      0.28 * (torso - lag),
      roll + 0.012 * sin(t * 2.15),
      "YXZ",
    );
    root.position.set(0, (white ? -0.17 : 0.55) - 1.16 * (1 - lift) + bob, 0);
    if (white) {
      // Bone 130 is the white dragon's animated withers. Retain its rotation,
      // but suppress the translation spikes from blending the original Max clips.
      anchor();
      delta.multiplyMatrices(relative, bind);
      seatTarget.setFromRotationMatrix(relative.extractRotation(delta));
      seat.quaternion.copy(seatTarget);
      seat.position.set(0, 0.318, -0.245).applyQuaternion(seatTarget);
    } else {
      seat.position.set(0, -0.456, 0.036);
      seat.getWorldPosition(riderPoint.value).y += 0.28;
    }
  }
  return {
    root,
    seat,
    step,
    kind,
    get wing() {
      return wing;
    },
    get surge() {
      return surge;
    },
  };
}
export function lance(asset) {
  const weapon = asset.scene;
  const root = new T.Group();
  root.add(weapon);
  const fin = new T.Shape();
  fin.moveTo(0, -1.15);
  fin.bezierCurveTo(0.03, -0.57, 0.09, -0.36, 0.46, -0.83);
  fin.quadraticCurveTo(0.47, -0.24, 0.14, 0.06);
  fin.lineTo(0, 1.35);
  fin.lineTo(0, -1.15);
  const geo = new T.ExtrudeGeometry(fin, {
    depth: 0.026,
    bevelSegments: 3,
    bevelSize: 0.015,
    bevelThickness: 0.012,
  });
  geo.rotateX(Math.PI / 2);
  const gold = new T.MeshStandardMaterial({
    color: 0xffde89,
    roughness: 0.23,
    metalness: 0.31,
    emissive: 0x884511,
    side: T.DoubleSide,
  });
  const blue = new T.MeshStandardMaterial({
    color: 0x93f6ff,
    roughness: 0.24,
    emissive: 0x1387ba,
    side: T.DoubleSide,
  });
  const fins = [];
  const inlay = new T.MeshBasicMaterial({ color: 0xffefaa });
  const shape = new T.MeshStandardMaterial({ color: 0x273a58, roughness: 0.23, metalness: 0.41 });
  for (let i = 0; i < 26; i++) {
    const f = i / 25;
    const hoop = new T.Mesh(
      new T.TorusGeometry(0.084 + 0.03 * Math.sin(f * Math.PI), 0.006, 6, 24),
      i % 3 ? inlay : blue,
    );
    hoop.position.set(0, -0.038, -1.28 + f * 1.88);
    root.add(hoop);
    fins.push(hoop);
  }
  for (let side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const gem = new T.Mesh(new T.OctahedronGeometry(0.13), i === 1 ? shape : blue);
      gem.position.set(side * (0.21 + i * 0.092), -0.051, -0.36 - i * 0.21);
      root.add(gem);
      fins.push(gem);
    }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const mesh = new T.Mesh(geo, i === 1 ? blue : gold);
      mesh.position.set(0, -0.058 - i * 0.028, -i * 0.14);
      mesh.scale.set(side * (1 - i * 0.13), 1, 1 - 0.12 * i);
      mesh.rotation.y = side * i * 0.2;
      root.add(mesh);
      fins.push(mesh);
    }
  return {
    root,
    flow(t, speed, turn, phase, hand, attack) {
      const u = T.MathUtils.smoothstep(phase, 0.02, 0.82);
      root.visible = true;
      root.scale.setScalar(1);
      root.position.copy(hand).multiplyScalar(1 - u);
      root.position.y -= 0.06 * u;
      root.rotation.set(0, 0, 0);
      weapon.rotation.set(T.MathUtils.lerp(0.34 + attack, Math.PI * 0.5, u), 0, 0.27 * (1 - u));
      const grip = 0.215 * (1 - u);
      weapon.position.set(0, grip, 0).applyQuaternion(weapon.quaternion);
      weapon.scale.set(1 + u, 1 + 0.56 * u, 1 + u);
      for (const o of fins) {
        o.visible = u > 0.07;
        o.scale.x = Math.sign(o.scale.x) * (0.01 + u);
        o.scale.z = 0.01 + u;
      }
      blue.emissiveIntensity = 1.13 + 0.29 * Math.sin(t * 4) + speed;
    },
  };
}
