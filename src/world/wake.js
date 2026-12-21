import * as T from "three";

// The wake stays in world space. Fixed pools bound both allocation and draw calls.
export function wake(id, scene) {
  const electric = id === "keqing",
    group = new T.Group(),
    obj = new T.Object3D();
  const tones = electric
    ? [0xf0d8ff, 0xbf87ff, 0x8863ee, 0x8ee5ff]
    : [0xffabc1, 0xffdec8, 0xff7975, 0xffdf8a];
  scene.add(group);
  const shape = new T.Shape();
  shape.moveTo(0, -0.62);
  shape.bezierCurveTo(-0.65, -0.04, -0.41, 0.72, 0, 0.4);
  shape.bezierCurveTo(0.41, 0.72, 0.65, -0.04, 0, -0.62);
  const petal = new T.ShapeGeometry(shape, 6),
    attr = petal.attributes.position;
  for (let i = 0; i < attr.count; i++)
    attr.setZ(i, attr.getX(i) ** 2 * 0.9 + attr.getY(i) ** 2 * 0.42);
  function pool(g, count, glow) {
    const m = new T.InstancedMesh(
      g,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        opacity: glow ? 0.96 : 0.89,
        depthWrite: false,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
      }),
      count,
    );
    m.material.forceSinglePass = true;
    m.count = 0;
    m.frustumCulled = false;
    m.layers.set(1);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(m);
    return m;
  }
  const flakes = pool(petal, 240, false);
  const sparks = pool(new T.OctahedronGeometry(0.5).scale(1, 2.35, 1), 240, true);
  const particles = Array.from({ length: 240 }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    axis: new T.Vector3(),
    color: new T.Color(),
    life: 0,
  }));
  const count = 44;
  const samples = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    side: new T.Vector3(),
    age: 5,
  }));
  const ribbons = [];
  for (const side of [-1, 1])
    for (const glow of [false, true]) {
      const g = new T.PlaneGeometry(1, 1, 1, count - 1);
      const m = new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        blending: glow ? T.AdditiveBlending : T.NormalBlending,
        uniforms: { tint: { value: new T.Color(tones[glow ? 3 : 1]) }, strength: { value: 0 } },
        vertexShader:
          "varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 st; uniform vec3 tint;uniform float strength;
    void main(){float l=1.-abs(st.x*2.-1.);gl_FragColor=vec4(tint,strength*l*l*st.y);
    #include <colorspace_fragment>
    }`,
      });
      m.forceSinglePass = true;
      const mesh = new T.Mesh(g, m);
      mesh.frustumCulled = false;
      mesh.layers.set(1);
      group.add(mesh);
      ribbons.push({ g, m, glow, side });
    }
  let head = 0,
    index = 0,
    carry = 0,
    active = false;
  const prev = new T.Vector3(),
    right = new T.Vector3(),
    travel = new T.Vector3(),
    start = new T.Vector3();
  function reset() {
    group.visible = active = false;
    carry = 0;
    for (const p of particles) p.life = 0;
    for (const s of samples) s.age = 5;
  }
  reset();
  function update({ t, dt, angle, bank, pos, speed, phase, ground }) {
    const cruise = Math.min(speed / 20, 1.4),
      low = 1 - T.MathUtils.smoothstep(pos.y - ground, 1, 4);
    if (active && prev.distanceToSquared(pos) > 25) reset();
    if (!active && phase < 0.1) return;
    if (!active) {
      prev.copy(pos);
      active = true;
      carry = 20;
    }
    right.set(Math.cos(angle), 0, -Math.sin(angle));
    travel.subVectors(pos, prev);
    start.copy(pos).addScaledVector(travel, -1);
    start.x -= Math.sin(angle) * 0.58;
    start.z -= Math.cos(angle) * 0.58;
    const d = travel.length();
    carry += phase * (d * 11 + dt * (cruise * 34 + 6));
    const n = Math.min(40, Math.floor(carry));
    carry -= n;
    for (let i = 0; i < n; i++) {
      const a = particles[index++ % particles.length],
        s = index % 2 ? 1 : -1;
      a.axis.copy(right).multiplyScalar(s);
      a.p
        .copy(start)
        .addScaledVector(travel, (i + Math.random()) / n)
        .addScaledVector(a.axis, 0.27 + 0.17 * Math.random());
      a.v.copy(travel).multiplyScalar((0.34 + 0.62 * Math.random()) / Math.max(0.001, dt));
      a.v.addScaledVector(a.axis, (1.4 + Math.random() * 3.4 + low) * (1 + bank * s));
      a.v.y += 0.6 + Math.random() * 3.3;
      a.life = a.max = 0.55 + Math.random() * 0.85;
      a.seed = Math.random() * 6.28;
      a.spark = Math.random() < (electric ? 0.45 : 0.29);
      a.size = a.spark ? 0.014 + Math.random() * 0.042 : 0.036 + Math.random() * 0.072;
      a.color.set(tones[a.spark ? 3 : Math.floor(Math.random() * 3)]);
    }
    flakes.count = sparks.count = 0;
    for (const a of particles) {
      if (a.life <= 0) continue;
      a.life -= dt;
      const age = a.max - a.life,
        l = Math.max(0, a.life / a.max);
      a.v.multiplyScalar(Math.exp(-dt * 1.32));
      const spin = age * 8 + a.seed;
      a.v.addScaledVector(a.axis, Math.sin(spin) * dt * 5);
      a.v.y += (Math.cos(spin) * 4 - 2.5) * dt;
      a.p.addScaledVector(a.v, dt);
      obj.position.copy(a.p);
      obj.rotation.set(spin, a.seed + age * 4, a.spark ? age : spin * 0.69);
      obj.scale.setScalar(
        a.size *
          Math.min(1, l * 3) *
          Math.min(1, age * 20) *
          Math.max(0, 1 - a.p.distanceTo(pos) / 7),
      );
      obj.updateMatrix();
      const mesh = a.spark ? sparks : flakes;
      mesh.setMatrixAt(mesh.count, obj.matrix);
      mesh.setColorAt(mesh.count++, a.color);
    }
    for (const m of [flakes, sparks])
      if (m.count) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    for (const s of samples) s.age += dt;
    if (phase > 0.4 && (d > 0.001 || samples[head].age > 0.04)) {
      head = (head + 1) % count;
      const sample = samples[head];
      sample.age = 0;
      sample.p.copy(start).add(travel);
      sample.side.copy(right);
    }
    for (const { g, m, glow, side } of ribbons) {
      const p = g.attributes.position;
      m.uniforms.strength.value = phase * Math.min(1, cruise * 2) * (glow ? 0.62 : 1);
      let last = samples[head];
      for (let i = 0; i < count; i++) {
        const s = samples[(head + count - i) % count],
          f = Math.min(1, s.age / 0.65);
        if (f < 1) last = s;
        const spread = 0.34 + f * (0.98 + low * 0.65) + 0.09 * Math.sin(9 * f - t * 4);
        const bolt =
          electric && !glow ? 0.046 * Math.sin(i * 2.7 + Math.floor(t * 19)) * (1 - f) : 0;
        const lift =
          bolt +
          f * (0.39 + 0.23 * Math.sin(t * 4 - 8 * f + side)) +
          (electric && !glow ? 0.024 * Math.sin(i * 2.4 + t * 13) : 0);
        for (let k = 0; k < 2; k++) {
          const r = side * spread + bolt + (k - 0.5) * (glow ? 0.31 : 0.107) * (1 - f);
          p.setXYZ(
            i * 2 + k,
            last.p.x + last.side.x * r,
            last.p.y + lift,
            last.p.z + last.side.z * r,
          );
        }
      }
      p.needsUpdate = true;
    }
    prev.copy(pos);
    group.visible = true;
    if (!phase && !flakes.count && !sparks.count) reset();
  }
  return { reset, update };
}
