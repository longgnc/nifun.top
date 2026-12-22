import { fixedMount } from "./roster.js";
import { carrier } from "./carriers.js";
import { gravity, touchdown } from "./jump.js";
import * as T from "three";
import { isRider } from "./companions.js";
import { traveller } from "./traveller.js";

function ribbon() {
  const geo = new T.BufferGeometry();
  const xyz = new T.BufferAttribute(new Float32Array(48 * 3), 3);
  const color = new T.BufferAttribute(new Float32Array(48 * 4), 4);
  geo.setAttribute("position", xyz);
  geo.setAttribute("color", color);
  const line = new T.Line(
    geo,
    new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  line.frustumCulled = false;
  function trace(path, now) {
    let k = 0;
    for (let i = Math.max(0, path.length - 48); i < path.length; i++) {
      const { x, y, z, t } = path[i];
      const opacity = (t - now + 2800) / 3200;
      if (opacity <= 0) continue;
      xyz.setXYZ(k, x, y + 0.08, z);
      color.setXYZW(k++, 1, 0.73, 0.36, opacity);
    }
    xyz.needsUpdate = color.needsUpdate = true;
    geo.setDrawRange(0, k);
    line.visible = k > 1;
  }
  return { line, trace };
}
export function visitors(scene, files, soft) {
  const visible = new Map(),
    screen = new T.Vector3(),
    target = new T.Vector3();
  const capacity = soft ? 2 : matchMedia("(pointer: coarse)").matches ? 4 : 8;
  function release(id, entry) {
    visible.delete(id);
    scene.remove(entry.group);
    entry.group.traverse((o) => {
      if (o.geometry && !files.shared.has(o.geometry)) o.geometry.dispose();
      o.skeleton?.dispose();
      if (o.isInstancedMesh) o.dispose();
      o.material?.dispose();
    });
  }
  function clear() {
    for (const pair of visible) release(...pair);
  }
  let loading = false;
  async function load(id, entry, { rider, beast, npc, phase }) {
    try {
      const mountKey = fixedMount[rider] ?? (isRider(rider) ? beast : null);
      const [rig, weapon, animal] = await Promise.all([
        files.get(rider),
        rider === "cord" ? files.get("lance") : null,
        mountKey && (!npc || phase) ? files.get(mountKey) : null,
      ]);
      if (visible.get(id) !== entry) return;
      const a = traveller(rig, entry.group, rider, weapon);
      if (animal) a.summon(carrier(animal, mountKey));
      entry.actor = a;
      scene.add(entry.group);
    } catch {
      entry.retry = performance.now() + 6000;
    }
  }
  function draw(peers, camera, t, dt, crowd) {
    const now = performance.now();
    if (!peers?.size && !crowd.length) {
      if (visible.size) clear();
      return [];
    }
    const tags = [],
      near = [];
    camera.updateMatrixWorld();
    for (const p of [...(peers?.values() ?? []), ...crowd]) {
      if (!p.pose) continue;
      const { x, y, z } = p.pose,
        d = camera.position.distanceTo(target.set(x, y, z));
      if (d < (p.npc ? (p.pose.phase ? 98 : 52) : 130)) near.push({ p, d });
    }
    near.sort(
      (a, b) =>
        Number(!!a.p.npc) - Number(!!b.p.npc) ||
        a.d - (visible.has(a.p.id) ? 2 : 0) - (b.d - (visible.has(b.p.id) ? 2 : 0)),
    );
    const ids = new Set(
      near
        .slice(0, crowd[0]?.festival ? (soft ? 6 : capacity === 4 ? 9 : 16) : capacity)
        .map(({ p }) => p.id),
    );
    for (const [id, v] of visible) if (!ids.has(id)) release(id, v);
    for (const { p, d } of near) {
      const { id, pose } = p;
      if (!ids.has(id)) break;
      const kind = pose.rider + (isRider(pose.rider) ? pose.beast : "");
      target.set(pose.x, pose.y, pose.z);
      let v = visible.get(id);
      if (!v || v.kind !== kind || now > v.retry) {
        if (p.npc && loading) continue;
        if (v) release(id, v);
        v = { group: new T.Group(), kind, pos: target.clone(), angle: pose.angle, trail: ribbon() };
        v.group.add(v.trail.line);
        visible.set(id, v);
        if (p.npc) {
          loading = true;
          load(id, v, pose).finally(() => {
            loading = false;
          });
        } else load(id, v, pose);
      }
      const mix = p.npc && !p.festival ? 1 : 1 - Math.exp(-dt * 17);
      v.pos.lerp(target, v.pos.distanceToSquared(target) > 196 ? 1 : mix);
      const a = pose.angle - v.angle;
      v.angle += Math.atan2(Math.sin(a), Math.cos(a)) * mix;
      const lag = p.npc ? 0 : Math.max(0, now - p.at) / 1000;
      const rate =
        pose.clip === "Walk_back"
          ? 1.5
          : pose.clip.startsWith("Walk")
            ? 1.25
            : pose.clip.startsWith("Run")
              ? 1.18
              : 1;
      if (v.actor) {
        // Keep the short takeoff and landing poses aligned to the transmitted arc.
        if (pose.clip === "Jump") {
          const lead = Math.min(0.095, lag);
          v.pos.y =
            pose.time >= touchdown
              ? pose.ground
              : Math.max(pose.ground, pose.y + pose.climb * lead - 0.5 * gravity * lead * lead);
        }
        v.actor.pose({
          ...pose,
          dt,
          t,
          pos: v.pos,
          angle: v.angle,
          remoteTime: pose.time + Math.min(lag, pose.clip === "Jump" ? 0.095 : 1.2) * rate,
        });
        if (!p.npc) v.trail.trace(p.path, now);
      }
      if (p.festival) continue;
      if (p.npc && (!v.actor || d > 22 || d < 1.2)) continue;
      screen.copy(v.pos);
      screen.y += 2.03 + pose.phase * (isRider(pose.rider) ? 0.32 : 0.1);
      screen.project(camera);
      if (
        screen.z < 1 &&
        screen.z > -1 &&
        Math.abs(screen.x) < 1 &&
        Math.abs(screen.y) < 1 &&
        d < 80
      )
        tags.push({ player: p, x: 50 + screen.x * 50, y: 50 - screen.y * 50, ready: !!v.actor });
    }
    return tags;
  }
  return { draw, clear };
}
