import { districts } from "./atlas.js";
import { floor, solid } from "./valley.js";
import { names, isRider } from "./companions.js";
import { population } from "./population.js";
const { sin, cos, PI, atan2, hypot } = Math;
const turn = (t) => {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
};
function stroll(rider, x, z, u, v, gesture, run = false) {
  const distance = hypot(x - u, z - v),
    speed = run ? 4.35 : 2.35,
    travel = distance / speed + 0.45;
  const leg = travel + 4.6,
    heading = atan2(u - x, v - z);
  return (t) => {
    const a = t % (2 * leg),
      back = a >= leg,
      f = a % leg;
    // Integrate a trapezoidal speed curve so the feet settle before the turn.
    const ramp = (s) => (s * s) / 0.9;
    const progress =
      ((f < 0.45
        ? ramp(f)
        : f < travel - 0.45
          ? f - 0.225
          : f < travel
            ? travel - 0.45 - ramp(travel - f)
            : travel - 0.45) *
        speed) /
      distance;
    const k = back ? 1 - progress : progress,
      walking = f < travel;
    const rest = f - travel;
    return {
      rider,
      lane: x === u ? "x" : "z",
      x: x + (u - x) * k,
      z: z + (v - z) * k,
      angle: heading + PI * ((back ? 1 : 0) + turn((rest - 3.65) / 0.89)),
      speed: walking ? speed * Math.min(1, f / 0.45, (travel - f) / 0.45) : 0,
      run: walking && run,
      clip: walking ? (run ? "Run" : "Walk") : rest < 3.45 ? gesture : "IdleC",
      time: walking ? f * (run ? 1.18 : 1.25) : rest,
    };
  };
}
function talk(rider, x, z, side, lines) {
  return (t, paired) => {
    const turnTime = t % 20,
      index = Math.floor(turnTime / 5),
      offset = turnTime % 5;
    const speaking = paired && index % 2 === side && offset < 3.9;
    return {
      rider,
      x,
      z,
      angle: (side ? -1 : 1) * 1.4,
      clip: speaking ? (index === 3 ? "Laugh" : "Talk") : paired ? "IdleC" : "IdleB",
      speech: speaking ? lines[index] : "",
      time: speaking ? offset : t,
    };
  };
}
function flight(rider, cx, cz, rx, rz, h, period, beast) {
  return (t) => {
    const w = (PI * 2) / period,
      a = t * w,
      dx = -rx * w * sin(a),
      dz = rz * w * cos(a);
    return {
      rider,
      beast,
      x: cx + rx * cos(a),
      z: cz + rz * sin(a),
      y: h + 3 * sin(2 * a),
      speed: hypot(dx, dz),
      angle: atan2(dx, dz),
      bank: 0.18 + 0.1 * cos(2 * a),
      climb: 6 * w * cos(2 * a),
      phase: 1,
      clip: isRider(rider) ? "Ride" : "IdleC",
      time: t,
    };
  };
}
const courtyard = ["听，桥那边有笛声。", "是灯市开了吧？", "一起去看看？", "好呀，等我拿把伞。"];
const market = ["新烤的栗子，尝尝？", "闻着就香。", "给你多装两颗。", "那我请你喝茶！"];
const routes = [
  stroll("riko", 9.72, 4.35, 9.72, 9.95, "Bye"),
  talk("tang", -2.85, 3.48, 0, courtyard),
  talk("yu", -1.12, 3.48, 1, courtyard),
  flight("keqing", 0, -13, 32, 24, 19, 18),
  stroll("cord", -125, -133.45, -172, -133.45, "IdleB"),
  stroll("riko", -62, -134.85, -38, -134.85, "Bye"),
  stroll("yu", 175.2, -220, 175.2, -240, "Pray"),
  talk("keqing", -136, -135.58, 0, market),
  talk("tang", -134.2, -135.58, 1, market),
  flight("yu", -49, -140, 49, 28, 52, 23, "cloud"),
  stroll("keqing", 70, -133.4, 124, -133.4, "DanceA", true),
  stroll("tang", 12.6, 246, 12.6, 201, "IdleB"),
  stroll("riko", 194.72, 178, 194.72, 123, "Bye", true),
  stroll("cord", -129, 148.75, -188, 148.75, "DanceB"),
  stroll("tang", -235.4, 40, -235.4, 22, "Shy"),
  flight("tang", -50, -765, 38, 42, 208, 20, "mystic"),
  flight("riko", -40, 52, 33, 21, 24, 17),
  stroll("cord", -66, 147.22, -45, 147.22, "IdleB"),
  stroll("tang", -196, -134.42, -181, -134.42, "Pray"),
  stroll("yu", 139, -134.48, 166, -134.48, "Laugh"),
  // Each market has three parallel lanes and two back streets. Keep the
  // ends clear of the main promenade, so independent phases never collide.
  ...districts.slice(0, 4).flatMap(([x, z], i) => {
    const cast = ["riko", "cord", "tang", "yu", "keqing"];
    return [-1, 1].flatMap((side) => [
      ...[-32, 0, 32]
        .filter((dx) => i !== 2 || dx !== 0)
        .map((dx, j) =>
          stroll(
            cast[(i + j + (side + 1)) % 5],
            x + dx + 0.46 * side,
            z + side * 6.6,
            x + dx + 0.46 * side,
            z + side * 25.4,
            "Bye",
            j === 1,
          ),
        ),
      stroll(cast[(i + 3) % 5], x - 26, z + 31 * side, x + 26, z + 31 * side, "IdleB", side === 1),
    ]);
  }),
];
// Short lateral detour around a visitor. Keep the timetable and return to the route.
function passVisitor(frame, visitors) {
  const side = frame.lane,
    along = side === "x" ? "z" : "x";
  for (const v of visitors) {
    if (!v || Math.abs(frame[side] - v[side]) > 1.05 || Math.abs(frame[along] - v[along]) > 2.4)
      continue;
    const delta = frame[side] - v[side];
    const k = turn((2.4 - Math.abs(frame[along] - v[along])) / 1.55);
    if (Math.abs(floor(frame.x, frame.z) - v.y) > 1.6) continue;
    const original = frame[side];
    for (const sign of delta >= 0 ? [1, -1] : [-1, 1]) {
      frame[side] = original + (sign * 1.05 - delta) * k;
      if (!solid(frame.x, frame.z)) return;
    }
    frame[side] = original;
  }
}
export function residentsAt({ prefs, shared, seed }, seconds, visitors = []) {
  const list = [],
    count = population(prefs, shared);
  for (let i = 0; i < count; i++) {
    const pair = i === 1 || i === 2 ? 1 : i === 7 || i === 8 ? 7 : -1;
    const paired = pair >= 0 && count > pair + 1 && (shared <= pair || shared > pair + 1);
    const t = seconds + (i < shared ? 0 : seed) + (paired ? pair : i) * 7;
    const frame = routes[i](t, paired);
    // Remote routes are analytic. Skip ground sampling and avoidance until a visitor approaches.
    if (
      visitors[0] &&
      Math.hypot(frame.x - visitors[0].x, frame.z - visitors[0].z) > (frame.phase ? 140 : 82)
    )
      continue;
    if (frame.lane) passVisitor(frame, visitors);
    const ground = floor(frame.x, frame.z);
    const pose = {
      npc: true,
      ground,
      phase: 0,
      bank: 0,
      climb: 0,
      right: 0,
      forward: frame.speed ? 1 : 0,
      speed: 0,
      run: false,
      y: ground,
      state: frame.phase ? "sword" : "walk",
      ...frame,
    };
    list.push({ id: "npc-" + i, npc: true, name: names[pose.rider], pose, speech: frame.speech });
  }
  return list;
}
