import * as T from "three";
export const names = {
  riko: "梨子",
  keqing: "刻晴",
  cord: "柯黛莉娅",
  tang: "沈绯衣",
  yu: "玉玲珑",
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
      m.customProgramCacheKey = () => (sail ? "sun-sail" : "jade-scale");
      m.onBeforeCompile = (shader) => {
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
  const tail = Array.from({ length: 11 }, (_, i) => model.getObjectByName("tail" + i));
  const clips = Object.fromEntries(asset.animations.map((a) => [a.name, mixer.clipAction(a)]));
  let wing = -1,
    playing,
    beat = 0;
  function step({ climb, bank, dt, speed, forward, phase, t, state }) {
    if (phase <= 0.001) {
      root.visible = false;
      return 0;
    }
    const glide = climb < -2 || (speed > (white ? 29 : 13) && climb < 3);
    const tag =
      state === "launch"
        ? "takeoff"
        : forward < 0
          ? "back"
          : speed < 1
            ? "hover"
            : Math.abs(bank) > 0.15
              ? bank > 0
                ? "left"
                : "right"
              : glide
                ? "glide"
                : "fly";
    const next = white ? clips[tag] : clips.Animation;
    if (next !== playing) {
      next.reset().play();
      if (playing) {
        playing.fadeOut(0.26);
        next.fadeIn(0.26);
      }
      playing = next;
    }
    if (white) {
      next.timeScale = tag === "takeoff" ? 1.09 : 1;
    } else {
      // Bring the wings to horizontal before a glide. Keep the tail responding.
      beat += dt * (climb > 1 ? 1.4 : 1);
      next.timeScale = 0;
      const span = next.getClip().duration;
      next.time = beat % span;
      next.setEffectiveWeight(T.MathUtils.damp(next.weight, glide ? 0.08 : 1, 4, dt));
    }
    mixer.update(dt);
    wing = white || glide ? -1 : next.time / next.getClip().duration;
    if (!white)
      for (const [i, b] of tail.entries()) {
        if (b) b.rotateZ((0.038 * Math.sin(4 * t - 0.42 * i) + bank * 0.081) * (1 - next.weight));
      }
    const lift = T.MathUtils.smoothstep(phase, 0, 0.64);
    root.visible = phase > 0.001;
    root.scale.setScalar(lift);
    root.rotation.set(-T.MathUtils.clamp(climb * 0.019, -0.21, 0.46), 0, bank * 0.57, "YXZ");
    root.position.set(0, -0.15 - 1.16 * (1 - lift) + 0.055 * Math.sin(t * 4), 0);
    return root.position.y;
  }
  return {
    root,
    step,
    kind,
    get wing() {
      return wing;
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
    flow(t, speed, turn, phase) {
      const u = T.MathUtils.smoothstep(phase, 0.02, 0.82);
      root.visible = true;
      root.scale.setScalar(1);
      root.position.set(0.22 * (1 - u), 0.94 * (1 - u) - 0.06 * u, -0.18 * (1 - u));
      root.rotation.set(0, 0, 0);
      weapon.rotation.set(Math.PI * 0.5 * u, 0, 0.32 * (1 - u));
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
