import * as T from "three";
import { encounter, flightOrders, routePoint, aimPoint } from "./skyFlight.js";
import { floor } from "./valley.js";
const V = T.Vector3,
  { sin, cos } = Math,
  { smoothstep } = T.MathUtils;
const up = new V(0, 1, 0),
  front = new V(0, 0, 1);
function halo() {
  const data = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const d = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 32;
    data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 2.5)], 4 * i);
  }
  const map = new T.DataTexture(data, 64, 64);
  map.needsUpdate = true;
  return map;
}
function vehicle(obj, id, map) {
  const jets = [],
    ports = [],
    root = new T.Group();
  const exhaust = id ? [-3.16, -1.2, 1.2, 3.16] : [-0.89, 0.89];
  const scale = id ? 1.12 : 1.42;
  root.scale.setScalar(scale);
  root.add(obj);
  for (const x of exhaust) {
    const pipe = new T.Group();
    pipe.position.set(x, id ? 0.17 : 0, id ? -6.28 : -1.01);
    const r = id ? 0.285 : 0.116;
    const rim = new T.Mesh(
      new T.CylinderGeometry(r * 1.25, r * 1.46, r * 1.5, 16, 1, true),
      new T.MeshStandardMaterial({ color: 0x344765, metalness: 0.65, side: T.DoubleSide }),
    );
    rim.rotation.x = Math.PI / 2;
    const jet = new T.Group();
    for (const [size, len, color, opacity] of [
      [1, 1, 0x138dff, 0.6],
      [0.61, 0.61, 0xacfaff, 0.95],
      [0.37, 0.37, 0xffffff, 1],
    ]) {
      const length = len * r * 13;
      const plume = new T.Mesh(
        new T.ConeGeometry(r * size, length, 14, 1, true),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          blending: T.AdditiveBlending,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      plume.position.z = -length / 2;
      plume.rotation.x = -Math.PI / 2;
      jet.add(plume);
    }
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: 0x4dbaff,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flare.scale.setScalar(13 * r);
    flare.position.z = -r;
    pipe.add(rim, jet, flare);
    root.add(pipe);
    jets.push({ pipe, jet, flare, r });
  }
  for (const x of id ? [-1.43, 1.43, 0] : [-0.35, 0.35]) {
    const p = new V(x, id ? (x ? -0.55 : 0.67) : -0.95, id ? (x ? 4.7 : 5.85) : 1.16);
    ports.push(p);
  }
  return { root, jets, ports, last: new V(), distance: 0 };
}
function strokePool(group) {
  const pen = new T.Object3D(),
    v = new V(),
    color = new T.Color();
  const rods = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 7),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
    500,
  );
  rods.frustumCulled = false;
  rods.count = 0;
  group.add(rods);
  function stroke(a, b, r, c, power = 1) {
    if (rods.count >= 500 || power <= 0) return;
    v.subVectors(b, a);
    const len = v.length();
    if (len < 0.001) return;
    pen.position.lerpVectors(a, b, 0.5);
    pen.scale.set(r, len, r);
    pen.quaternion.setFromUnitVectors(up, v.normalize());
    pen.updateMatrix();
    rods.setMatrixAt(rods.count, pen.matrix);
    rods.setColorAt(rods.count++, color.set(c).multiplyScalar(power));
  }
  function end() {
    rods.instanceMatrix.needsUpdate = true;
    if (rods.instanceColor) rods.instanceColor.needsUpdate = true;
  }
  return {
    stroke,
    end,
    start() {
      rods.count = 0;
    },
  };
}
function impact(group, map) {
  const g = new T.Group();
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map,
      transparent: true,
      color: 0x89dfff,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  const ring = new T.Mesh(
    new T.RingGeometry(0.84, 1, 36),
    new T.MeshBasicMaterial({
      color: 0x86e4ff,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  const soot = new T.Mesh(
    new T.PlaneGeometry(3, 3),
    new T.MeshBasicMaterial({
      map,
      color: 0x251611,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const dust = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  g.add(glow, ring, soot, dust);
  g.visible = false;
  group.add(g);
  return (hit, age, stroke) => {
    g.visible = age >= 0 && age < 2.45;
    if (!g.visible) return;
    const { point, normal, kind } = hit;
    const ground = kind === "ground",
      building = kind === "building";
    g.position.copy(point).addScaledVector(normal, 0.04);
    g.quaternion.setFromUnitVectors(front, normal);
    glow.scale.setScalar(12 + age * 28);
    glow.material.opacity = Math.max(0, 1 - age * 4);
    soot.material.opacity = kind === "air" ? 0 : 0.84 * (1 - age / 2.45);
    ring.scale.setScalar(0.22 + age * 8);
    ring.material.opacity = Math.max(0, 0.85 - age * 1.9);
    dust.material.color.set(ground ? 0xd8c197 : building ? 0xbcb3a1 : 0x82dfff);
    dust.scale.setScalar(2 + age * (ground ? 8 : 4));
    dust.position.z = 0.14 + age * 1.7;
    dust.material.opacity = Math.max(0, 0.68 - age * 0.48);
    if (age > 0.63) return;
    for (let i = 0; i < 16; i++) {
      const dir = new V(cos(i * 2.4), sin(i * 2.4), 0.27 + (i % 7) * 0.19).applyQuaternion(
        g.quaternion,
      );
      const a = point.clone().addScaledVector(dir, age * (3 + (i % 6)));
      a.y -= age * age * 6;
      stroke(
        a,
        a.clone().addScaledVector(dir, 0.15 + age * 0.9),
        0.047,
        building ? 0xffae47 : ground ? 0xffde99 : 0x8bdfff,
        1.8 - age * 2.85,
      );
    }
  };
}
// Sample the terrain once per encounter. Look ahead for ridges so the nose
// starts climbing before the craft reaches a roof or valley wall.
function waypoints(event, id) {
  const path = Array.from({ length: 601 }, (_, i) => routePoint(event, id, i * 0.075 - 1.5));
  for (const seq of [path, path.slice().reverse()]) {
    for (let i = 1; i < seq.length; i++) seq[i].y = Math.max(seq[i].y, seq[i - 1].y - 1.5);
  }
  for (let k = 0; k < 3; k++) {
    const y = path.map((p) => p.y);
    for (let i = 1; i < path.length - 1; i++)
      path[i].y = Math.max(y[i], (y[i - 1] + y[i] * 2 + y[i + 1]) * 0.25);
  }
  return path;
}
export function flightPaths(event) {
  const routes = [waypoints(event, 0), waypoints(event, 1)];
  const [a, b] = routes;
  for (let j = 0; j < a.length; j++) {
    const d = Math.hypot(a[j].x - b[j].x, a[j].z - b[j].z);
    if (d < 20) b[j].y = Math.max(b[j].y, a[j].y + Math.sqrt(400 - d * d));
  }
  for (const seq of [b, b.slice().reverse()])
    for (let j = 1; j < seq.length; j++) seq[j].y = Math.max(seq[j].y, seq[j - 1].y - 1.9);
  return routes.map((path) => {
    const curve = new T.CatmullRomCurve3(path);
    return (t, out = new V()) => curve.getPoint(T.MathUtils.clamp((t + 1.5) / 45, 0, 1), out);
  });
}
export function patrol(scene, wash, files) {
  const group = new T.Group(),
    map = halo(),
    lines = strokePool(group);
  const impacts = Array.from({ length: 14 }, () => impact(group, map));
  group.visible = false;
  scene.add(group);
  let ships,
    loading = false,
    seed,
    paths,
    orders,
    prev = -1,
    shots = [],
    serial = 0;
  const trace = scene.userData.structures.trace;
  function load() {
    if (loading) return;
    loading = true;
    Promise.all(["tie", "eagle"].map((k) => files.get(k)))
      .then((models) => {
        ships = models.map(({ scene: obj }, i) => vehicle(obj, i, map));
        for (const s of ships) group.add(s.root);
      })
      .catch(() => {
        loading = false;
      });
  }
  return (clock, camera) => {
    for (const v of wash.value) v.w = 0;
    const e = clock == null ? null : encounter(clock);
    group.visible = false;
    if (!e) {
      prev = -1;
      return;
    }
    if (!ships) {
      load();
      return;
    }
    if (Math.hypot(camera.position.x - e.x, camera.position.z - e.z) > 535) {
      prev = -1;
      return;
    }
    if (seed !== e.seed || prev > e.t) {
      for (const reset of impacts) reset(null, -1);
      seed = e.seed;
      prev = -1;
      orders = flightOrders(e);
      paths = flightPaths(e);
      shots = [];
    }
    group.visible = true;
    const { t } = e,
      audio = { jets: [], cues: [] };
    const listenerRight = new V(1, 0, 0).applyQuaternion(camera.quaternion);
    function spatial(p) {
      const v = p.clone().sub(camera.position),
        d = v.length();
      return { d, pan: v.normalize().dot(listenerRight), level: 1 / (1 + (d / 64) ** 2) };
    }
    const aim = (order, f) =>
      order.mode === "roof" || order.mode === "strafe"
        ? aimPoint(e, order, f, new V())
        : paths[1 - order.side](f + (order.mode === "charge" ? 0 : 0.21));
    lines.start();
    for (let i = 0; i < 2; i++) {
      const { root, jets, ports } = ships[i],
        path = paths[i],
        p = path(t, root.position);
      const velocity = path(t + 0.09)
        .sub(path(t - 0.09))
        .multiplyScalar(1 / 0.18);
      const heading = velocity.clone().normalize();
      const next = orders.find((o) => o.side === i && t > o.start - 1.1 && t < o.start + 1.61);
      if (next) {
        const w =
          smoothstep(t, next.start - 1.1, next.start - 0.04) *
          (1 - smoothstep(t, next.start + 0.73, next.start + 1.61));
        const rotation = new T.Quaternion().setFromUnitVectors(
          heading,
          aim(next, t).sub(p).normalize(),
        );
        heading.applyQuaternion(new T.Quaternion().slerp(rotation, w));
      }
      root.lookAt(p.clone().add(heading));
      root.rotateZ(0.36 * sin(t * 1.18 + i) + 0.18 * sin(t * 2.6));
      root.updateMatrixWorld(true);
      const sound = spatial(p);
      sound.pitch = T.MathUtils.clamp(
        1 + velocity.dot(camera.position.clone().sub(p).normalize()) / 135,
        0.58,
        1.48,
      );
      sound.level *= smoothstep(t, 0, 2) * (1 - smoothstep(t, 40, 42));
      audio.jets.push(sound);
      for (let j = 0; j < 2; j++) {
        const a = path(t - j * 0.43);
        wash.value[i * 2 + j].set(
          a.x,
          a.z,
          j ? 460 : 280,
          (1 - smoothstep(a.y - floor(a.x, a.z), 9, 49)) * (j ? 0.55 : 1),
        );
      }
      for (const { jet, pipe, flare, r } of jets) {
        const intensity = 0.65 + Math.min(1, velocity.length() / 44) + 0.12 * sin(t * 58 + r * 27);
        jet.scale.z = intensity;
        flare.material.opacity = intensity * 0.89;
        const tip = pipe.getWorldPosition(new V());
        const delta = tip.clone().sub(p);
        let old = tip;
        for (let j = 1; j <= 11; j++) {
          const a = j / 11,
            b = path(t - a * 0.96).addScaledVector(delta, 1 - a * 0.72);
          lines.stroke(old, b, r * (1 + a) * 1.52, 0x1278ff, 0.46 * (1 - a) ** 2);
          old = b;
        }
      }
      if (next)
        for (let j = 0; j < next.count; j++) {
          const f = next.start + j * (next.mode === "twin" ? 0.29 : 0.157);
          if (t < f || prev >= f || t - f > 0.17) continue;
          const target = aim(next, f),
            beam = next.mode === "charge";
          const barrels = next.mode === "twin" || i === 0 ? [0, 1] : [beam ? 2 : j % 2];
          const src = barrels.map((k) => root.localToWorld(ports[k].clone()));
          const hit = trace(src[0], target);
          const span = beam ? 0 : Math.min(0.38, src[0].distanceTo(hit.point) / 357);
          shots.push({ hit, src, beam, start: f, span, id: serial++ % impacts.length });
          audio.cues.push({ ...sound, kind: beam ? "beam" : "shot" });
        }
    }
    for (const shot of shots) {
      const { hit, src, start, span, id, beam } = shot,
        age = t - start;
      if (age < span + 0.08 || (beam && age < 0.32))
        for (const a of src) {
          const length = a.distanceTo(hit.point);
          const end = beam ? 1 : Math.min(1, age / Math.max(0.001, span));
          const head = a.clone().lerp(hit.point, end);
          const tail = beam
            ? a
            : a.clone().lerp(hit.point, Math.max(0, end - 10 / Math.max(1, length)));
          const size = beam ? 0.25 : 0.105;
          lines.stroke(tail, head, size * 3.6, 0x067eff, 0.28);
          lines.stroke(tail, head, size * 1.8, 0x36acff, 0.9);
          lines.stroke(tail, head, size, 0xddffff, 1.55);
          lines.stroke(a, a.clone().lerp(head, 0.09), size * 2.8, 0x82cbff, 1);
        }
      if (age >= span && prev < start + span)
        audio.cues.push({ ...spatial(hit.point), kind: hit.kind });
      impacts[id](hit, age - span, lines.stroke);
    }
    shots = shots.filter((o) => t - o.start - o.span < 2.45);
    lines.end();
    prev = t;
    return audio;
  };
}
