import { extent, stops, crossings, river } from "./atlas.js";
import * as T from "three";
import { floor, solid, clearance, landing } from "./valley.js";

const { clamp, damp, lerp, smoothstep } = T.MathUtils;
const { sin, cos, atan2, PI } = Math;
export function pilot(camera, canvas, actor, scene) {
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
  function clear() {
    keys.clear();
    velocity.setScalar(0);
  }
  function home() {
    clear();
    pos.set(4.54, floor(4.54, 11.65), 11.65);
    yaw = atan2(pos.x, pos.z);
    angle = yaw + PI;
    pitch = -0.145;
    bank = turn = phase = 0;
    state = "walk";
    zoom = 1;
    note = "";
  }
  function toggle() {
    if (!started || state === "launch" || state === "land") return;
    const ground = floor(pos.x, pos.z);
    if (state === "sword") {
      if (pos.y - ground > 2.5 || !landing(pos.x, pos.z)) {
        note = pos.y - ground > 2.5 ? "请先降到离地 2.5 米以内" : "请移至空地上方";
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
      flightY = launchY + 1.18;
      state = "launch";
    }
    note = "";
    clear();
  }
  function advance(t, dt) {
    const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
    const forward = axis("KeyW", "KeyS"),
      right = axis("KeyD", "KeyA");
    yaw += axis("ArrowLeft", "ArrowRight") * dt * 1.8;
    pitch = clamp(pitch + axis("ArrowUp", "ArrowDown") * dt * 1.5, -1.22, 0.39);
    timeout -= dt;
    if (timeout < 0) note = "";
    if (state === "launch" || state === "land") {
      phase = clamp(phase + (state === "launch" ? dt : -dt) / 1.04, 0, 1);
      pos.y = lerp(launchY, flightY, smoothstep(phase, 0.22, 0.91));
      if (phase === 1) state = "sword";
      if (phase === 0) state = "walk";
    } else {
      const flying = state === "sword";
      const speed = (flying ? 18 : 2.35) * (keys.has("KeyE") ? 1.85 : 1);
      wish.set(right, 0, -forward).applyAxisAngle(T.Object3D.DEFAULT_UP, yaw);
      wish.clampLength(0, 1).multiplyScalar(speed);
      if (flying) wish.y = axis("Space", "ShiftLeft") * speed * 0.62;
      velocity.lerp(wish, 1 - Math.exp(-(flying ? 4.8 : 13) * dt));
      if (wish.x || wish.z) {
        const heading = flying
          ? atan2(wish.x, wish.z)
          : yaw + PI - (forward > 0 ? right * 0.66 : 0);
        const delta = heading - angle;
        angle += atan2(sin(delta), cos(delta)) * (1 - Math.exp(-dt * 10));
      }
      const steps = Math.ceil((dt * velocity.length()) / 0.14) || 1;
      for (let n = 0; n < steps; n++) {
        point.copy(pos).addScaledVector(velocity, dt / steps);
        if (flying || !solid(point.x, point.z)) {
          pos.x = clamp(point.x, -extent, extent);
          pos.z = clamp(point.z, -extent, extent);
        }
        const h = floor(pos.x, pos.z);
        pos.y = flying
          ? clamp(point.y, clearance(pos.x, pos.z), 218)
          : damp(pos.y, h, 28, dt / steps);
      }
      bank = damp(bank, flying ? turn - right * 0.21 : 0, 5, dt);
      turn = damp(turn, 0, 6, dt);
    }
    const ground = floor(pos.x, pos.z);
    const speed = velocity.length();
    actor.pose({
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
      run: keys.has("KeyE"),
      climb: velocity.y,
    });
    return { altitude: Math.max(0, pos.y - ground), wake: phase * Math.min(1, speed / 22) };
  }
  function chase() {
    const range = (3.68 + phase * 1.38) * zoom;
    const rail = crossings.reduce(
      (m, z) =>
        Math.max(
          m,
          (1 - smoothstep(Math.abs(pos.x - river(z)), 14, 20)) *
            (1 - smoothstep(Math.abs(pos.z - z), 2.5, 6)),
        ),
      0,
    );
    const aim = 1.06 + 0.76 * rail * (1 - phase) - 0.34 * phase + Math.max(0, 1 - zoom) * 0.62;
    follow.set(sin(yaw) * cos(pitch), -sin(pitch), cos(yaw) * cos(pitch));
    camera.position.copy(pos);
    camera.position.y += aim;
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
    camera.fov = 48 + phase * 5 + phase * Math.min(10, velocity.length() * 0.33);
    camera.clearViewOffset();
  }
  home();
  return {
    clear,
    home,
    toggle,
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
      zoom = index === 0 ? 1.54 : 1.34;
      yaw = heading;
      angle = yaw + PI;
      pitch = tilt;
      note = label;
      timeout = 1.8;
    },
    equip(next) {
      actor.hide();
      actor = next;
    },
    perform(name) {
      if (state === "walk") actor.perform(name);
    },
    key(k, down) {
      if (down && k === "Space" && !keys.has(k) && state === "walk") actor.perform("Jump");
      if (down) keys.add(k);
      else keys.delete(k);
    },
    zoom(d) {
      zoom = clamp(zoom * Math.exp(d * 0.001), 0.29, 2.3);
    },
    look(x, y) {
      yaw -= x * 0.0041;
      pitch = clamp(pitch - y * 0.0041, -1.22, 0.39);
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
      return { state, note, altitude, wake };
    },
  };
}
