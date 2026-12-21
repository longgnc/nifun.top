import { jumpMotion, takeoff, touchdown } from "./jump.js";
import { directorRoute, directorTime, previewTime, seam } from "./pass.js";
import { extent, stops, crossings, river } from "./atlas.js";
import * as T from "three";
import { floor, solid, clearance, landing } from "./valley.js";

const { clamp, damp, lerp, smoothstep } = T.MathUtils;
const { sin, cos, atan2, PI } = Math;
export function pilot(camera, canvas, actor, scene) {
  const jump = jumpMotion();
  const keys = new Set(),
    velocity = new T.Vector3(),
    wish = new T.Vector3();
  const start = new T.Vector3(11, 3.02, 21.4),
    saved = new T.Vector3(),
    pos = new T.Vector3();
  const follow = new T.Vector3(),
    point = new T.Vector3();
  let yaw = 0,
    pitch = 0,
    angle = 0,
    bank = 0,
    turn = 0,
    zoom = 1,
    started = false;
  let initialYaw = 0,
    initialPitch = 0,
    phase = 0,
    state = "walk",
    launchY = 0,
    flightY = 0;
  let note = "",
    timeout = 0;
  let acoustics;
  let steering = 0,
    turnSpeed = 0,
    tour = -1,
    stickX = 0,
    stickY = 0;
  function manual() {
    if (tour >= 0) {
      tour = -1;
      note = "";
      steering = turnSpeed = 0;
    }
  }
  function clear() {
    stickX = stickY = 0;
    keys.clear();
    velocity.setScalar(0);
    steering = turnSpeed = 0;
  }
  let spot = 0,
    residents = [];
  function occupied(x, z) {
    for (const { pose: p } of residents) {
      if (p.phase || Math.abs(p.x - x) > 0.76 || Math.abs(p.z - z) > 0.76) continue;
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < 0.76 ** 2 && d < (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2) return true;
    }
    return false;
  }
  function home() {
    jump.reset();
    tour = -1;
    clear();
    const x = 4.54 - (spot % 7) * 1.42,
      z = spot === 0 ? 11.65 : 12.5 + Math.floor(spot / 7) * 1.65 + (spot % 2) * 0.45;
    pos.set(x, floor(x, z), z);
    yaw = atan2(pos.x, pos.z);
    angle = yaw + PI;
    pitch = -0.145;
    bank = turn = phase = 0;
    state = "walk";
    zoom = 1;
    note = "";
  }
  function toggle() {
    manual();
    if (!started || state === "launch" || state === "land" || jump.active) return;
    const ground = floor(pos.x, pos.z);
    if (state === "sword") {
      const low = actor.riding ? 4.8 : 2.5;
      if (pos.y - ground > low || !landing(pos.x, pos.z)) {
        note = pos.y - ground > low ? "请先降到离地 " + low + " 米以内" : "请移至空地上方";
        timeout = 2.5;
        return;
      }
      flightY = pos.y;
      launchY = ground;
      state = "land";
    } else {
      if (Math.abs(pos.x) < 5.35 && Math.abs(pos.z) < 4.1) {
        note = "请到屋檐外御剑";
        timeout = 2.5;
        return;
      }
      launchY = pos.y;
      flightY = launchY + (actor.riding ? 3.7 : 1.18);
      state = "launch";
    }
    note = "";
    clear();
  }
  function advance(t, dt) {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    const foot = state === "walk",
      shift = keys.has("ShiftLeft") || keys.has("ShiftRight");
    const forward = clamp(
      axis("KeyW", "KeyS") + stickY + (foot ? axis("ArrowUp", "ArrowDown") : 0),
      -1,
      1,
    );
    const right = clamp(
      axis("KeyD", "KeyA") + stickX + (foot ? axis("ArrowRight", "ArrowLeft") : 0),
      -1,
      1,
    );
    const sprint = keys.has("KeyE") || (foot && shift) || Math.hypot(stickX, stickY) > 0.87;
    if (!foot) {
      yaw += axis("ArrowLeft", "ArrowRight") * dt * 1.8;
      pitch = clamp(pitch + axis("ArrowUp", "ArrowDown") * dt * 1.5, -1.22, 1.09);
    }
    timeout -= dt;
    if (timeout < 0) note = "";
    if (tour >= 0) {
      tour = Math.min(directorTime, tour + dt);
      const v = directorRoute(tour);
      wish.set(v.x, Math.max(v.y, clearance(v.x, v.z) + (actor.riding ? 2.65 : 0)), v.z);
      velocity.subVectors(wish, pos).divideScalar(Math.max(dt, 0.001)).clampLength(0, 38);
      pos.copy(wish);
      pitch = v.pitch;
      bank = v.bank;
      yaw = v.yaw;
      zoom = v.zoom;
      const delta = yaw + PI - angle;
      angle += atan2(sin(delta), cos(delta)) * (1 - Math.exp(-dt * 7));
      if (tour >= directorTime) {
        tour = -1;
        angle = yaw + PI;
        velocity.setScalar(0);
        note = "已飞回金芒台 · 自由飞行";
        timeout = 2;
      }
    } else if (state === "launch" || state === "land") {
      phase = clamp(phase + (state === "launch" ? dt : -dt) / (actor.riding ? 1.45 : 1.04), 0, 1);
      pos.y = lerp(launchY, flightY, smoothstep(phase, 0.22, 0.91));
      if (phase === 1) state = "sword";
      if (phase === 0) state = "walk";
    } else {
      const flying = state === "sword";
      const speed = (flying ? (actor.riding ? 23 : 18) : 2.35) * (sprint ? 1.85 : 1);
      const onDragon = flying && actor.riding;
      if (onDragon) {
        // Bank into a finite-radius arc. Camera and heading are independent
        // while orbiting a stationary mount, coupled again on forward input.
        steering = damp(steering, right * (sprint ? 1.05 : 1.45), 5.8, dt);
        yaw -= steering * dt;
        const throttle = forward || Math.abs(right) * 0.48;
        const error = yaw + PI - angle;
        const wanted = throttle ? clamp(atan2(sin(error), cos(error)) * 4, -2.1, 2.1) : 0;
        turnSpeed = damp(turnSpeed, wanted, 6.8, dt);
        angle += turnSpeed * dt;
        wish.set(sin(angle), 0, cos(angle)).multiplyScalar(speed * throttle);
      } else {
        wish.set(right, 0, -forward).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw);
        wish.clampLength(0, 1).multiplyScalar(speed);
        if (wish.x || wish.z) {
          const strafe = actor.id === "riko" && !forward;
          const heading =
            !flying && (strafe || (!sprint && forward < 0)) ? yaw + PI : atan2(wish.x, wish.z);
          const delta = heading - angle;
          angle += atan2(sin(delta), cos(delta)) * (1 - Math.exp(-dt * 10));
        }
      }
      if (flying) wish.y = (Number(keys.has("Space")) - Number(shift)) * speed * 0.62;
      velocity.lerp(wish, 1 - Math.exp(-(onDragon ? 3.9 : flying ? 4.8 : 13) * dt));
      const steps = Math.ceil((dt * velocity.length()) / 0.14) || 1;
      for (let n = 0; n < steps; n++) {
        point.copy(pos).addScaledVector(velocity, dt / steps);
        const underEave = jump.rise > 0.48 && Math.abs(point.x) < 5.35 && Math.abs(point.z) < 4.1;
        if (flying || (!underEave && !solid(point.x, point.z) && !occupied(point.x, point.z))) {
          pos.x = clamp(point.x, -extent, extent);
          pos.z = clamp(point.z, -seam - 684, extent);
        }
        const h = floor(pos.x, pos.z);
        pos.y = flying
          ? clamp(point.y, clearance(pos.x, pos.z) + (actor.riding ? 2.7 : 0), 268)
          : jump.active
            ? jump.step(h, dt / steps, Math.abs(pos.x) < 5.35 && Math.abs(pos.z) < 4.1)
            : damp(pos.y, h, 28, dt / steps);
      }
      const roll = onDragon
        ? clamp(-turnSpeed * 0.34 + steering * 0.09, -0.62, 0.62)
        : flying
          ? turn - right * 0.21
          : 0;
      bank = damp(bank, roll, 4.3, dt);
      turn = damp(turn, 0, 6, dt);
    }
    const ground = floor(pos.x, pos.z);
    const speed = velocity.length();
    const climb = jump.active ? jump.climb : velocity.y,
      jumpTime = jump.time;
    const cues = actor.pose({
      jumpTime,
      t,
      dt,
      pos,
      ground,
      angle,
      bank,
      phase,
      speed,
      forward,
      right,
      run: sprint,
      state,
      climb,
    });
    acoustics = {
      pos,
      yaw,
      angle,
      forward,
      right,
      run: sprint,
      phase,
      speed,
      bank,
      climb,
      ground,
      ...cues,
      jumping: jumpTime >= takeoff && jumpTime < touchdown,
    };
    return { altitude: Math.max(0, pos.y - ground), wake: phase * Math.min(1, speed / 22) };
  }
  function chase() {
    const range =
      (3.68 + phase * (actor.riding ? 7.65 : 1.38)) *
      zoom *
      (1 + 0.14 * Math.min(1.4, jump.rise)) *
      (1 + phase * (actor.riding ? 0.66 : 0.15) * clamp(1.48 - camera.aspect, 0, 1));
    const rail = crossings.reduce(
      (m, z) =>
        Math.max(
          m,
          (1 - smoothstep(Math.abs(pos.x - river(z)), 14, 20)) *
            (1 - smoothstep(Math.abs(pos.z - z), 2.5, 6)),
        ),
      0,
    );
    const aim =
      (actor.riding ? 0.16 * phase : 0) +
      1.06 +
      0.76 * rail * (1 - phase) -
      0.34 * phase +
      Math.max(0, 1 - zoom) * (actor.riding && phase > 0 ? -0.73 : 0.62);
    follow.set(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch));
    camera.position.copy(pos);
    // Keep the takeoff point in view. At close zoom follow more of the arc.
    camera.position.y += aim - Math.min(0.81, jump.rise * 0.58) * smoothstep(zoom, 0.58, 1);
    // Stop the camera before solid walls, instead of following through the building.
    for (let i = 1; i <= 22; i++) {
      point.copy(camera.position).addScaledVector(follow, range / 22);
      if (point.y < floor(point.x, point.z) + 0.22) break;
      if (
        i > 3 &&
        point.y < floor(point.x, point.z) + 6 &&
        floor(point.x, point.z) > -14 &&
        solid(point.x, point.z) &&
        state === "walk"
      )
        break;
      camera.position.copy(point);
    }
    camera.rotation.set(pitch, yaw, bank * 0.33, "YXZ");
    camera.fov =
      48 + phase * (actor.riding ? 2 : 5) + phase * Math.min(10, velocity.length() * 0.33);
    camera.clearViewOffset();
  }
  home();
  return {
    position: pos,
    setResidents(next) {
      residents = next;
    },
    clear,
    spawn(index) {
      spot = index;
      if (started && state === "walk" && Math.hypot(pos.x - 4.54, pos.z - 11.65) < 0.02) home();
    },
    manual,
    home,
    toggle,
    stick(x, y) {
      stickX = x;
      stickY = y;
      if (x || y) manual();
    },
    summon(b) {
      manual();
      actor.summon(b);
    },
    tour() {
      if (!started) return;
      home();
      state = "sword";
      phase = 1;
      tour = 0;
      const r = directorRoute(0);
      pos.set(r.x, r.y, r.z);
      yaw = r.yaw;
      angle = yaw + PI;
      pitch = r.pitch;
    },
    visit(index) {
      const spot = stops[index];
      if (!spot || !started) return;
      home();
      const [label, x, z, heading, tilt, fly] = spot;
      pos.set(x, floor(x, z), z);
      if (fly) {
        state = "sword";
        phase = 1;
        pos.y = fly;
      }
      zoom = index === 0 ? 1.54 : index >= 10 ? 1 : 1.34;
      yaw = heading;
      angle = yaw + PI;
      pitch = tilt;
      note = label;
      timeout = 1.8;
    },
    equip(next) {
      manual();
      steering = turnSpeed = 0;
      actor.hide();
      actor = next;
    },
    perform(name) {
      if (state === "walk" && !jump.active) actor.perform(name);
    },
    key(k, down) {
      if (down) manual();
      if (down && k === "Space" && !keys.has(k) && state === "walk" && started) jump.start();
      if (down) keys.add(k);
      else keys.delete(k);
    },
    zoom(d) {
      manual();
      zoom = clamp(zoom * Math.exp(d * 0.001), 0.29, 2.3);
    },
    look(x, y) {
      manual();
      yaw -= x * 0.0041;
      pitch = clamp(pitch - y * 0.0041, -1.22, 1.09);
      turn = clamp(turn - x * 0.006, -0.45, 0.45);
    },
    update(t, dt, amount, hover, entering) {
      camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      let wake = 0,
        altitude = 0;
      if (entering) {
        if (!started) {
          home();
          started = true;
        }
        if (amount >= 0.86) ({ wake, altitude } = advance(t, dt));
        chase();
        saved.copy(camera.position);
        initialYaw = yaw;
        initialPitch = pitch;
      } else started = false;
      if (amount !== 1 || !entering) {
        if (!entering || amount < 0.86) actor.hide();
        const p = camera.position.copy(start);
        p.x += hover.x * 1.18 + sin(t * 0.19) * 0.21;
        p.y += hover.y * 0.51 + cos(t * 0.27) * 0.074;
        const y = atan2(p.x + 0.06, p.z),
          x = atan2(2.96 - p.y, Math.hypot(p.x + 0.06, p.z));
        const diff = initialYaw - y;
        camera.rotation.set(
          lerp(x, initialPitch, amount),
          y + atan2(sin(diff), cos(diff)) * amount,
          0,
          "YXZ",
        );
        p.lerp(saved, amount);
        const fov = Math.max(25, (2 * Math.atan(0.494 / camera.aspect) * 180) / PI);
        camera.fov = lerp(fov, 48 + 5 * phase, amount);
        camera.setViewOffset(
          camera.aspect,
          1,
          -0.166 * camera.aspect * (1 - amount),
          0,
          camera.aspect,
          1,
        );
      }
      camera.updateProjectionMatrix();
      if (scene.userData.sightline) {
        scene.userData.sightline.value =
          entering && amount === 1 ? camera.position.distanceTo(pos) : 0;
      }
      return {
        state,
        note,
        altitude,
        wake,
        touring: tour >= 0,
        returning: tour >= previewTime,
        acoustics: entering && amount >= 0.86 ? acoustics : null,
      };
    },
  };
}
