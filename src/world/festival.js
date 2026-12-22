import cues from "./cues.js";
import list from "./dances.js";
import { population, defaultCrowd } from "./population.js";
export const cx = 235,
  cz = -30,
  deckY = 100,
  radius = 49;
export const distance = (x, z) => Math.hypot(x - cx, z - cz);
export const dockZ = cz + 60;
export const atDock = (x, z) => Math.hypot(x - cx, z - dockZ) <= 7.5;
export const walkway = (x, z) =>
  Math.hypot(x - cx, z - dockZ) <= 8.5 || (Math.abs(x - cx) < 3.1 && z >= cz + 46 && z <= dockZ);
export const onDeck = (x, y, z) => y >= deckY - 1 && (distance(x, z) <= radius || walkway(x, z));
export const towers = Array.from({ length: 11 }, (_, i) => {
  const a = ((i + 1) * Math.PI) / 6;
  return {
    x: cx + 39 * Math.sin(a),
    z: cz + 39 * Math.cos(a),
    a: a + Math.PI,
    tiers: i === 5 ? 5 : i % 2 ? 3 : 2,
    w: i === 5 ? 8 : 5.2,
  };
});
export function obstacle(x, z) {
  const r = distance(x, z);
  if (r < 23 || r > 53) return 0;
  if (Math.abs(r - 26) < 0.72) {
    const a = Math.atan2(x - cx, z - cz);
    if (Math.abs(Math.cos(8 * a)) < 0.22) return 8;
  }
  if (Math.abs(r - 36) < 1.42) {
    const a = Math.atan2(x - cx, z - cz);
    if (Math.abs(Math.cos(6 * a)) < 0.22) return 10;
  }
  if (r >= 27 && r < 53) {
    for (const p of towers) {
      const dx = x - p.x,
        dz = z - p.z;
      const u = Math.abs(dx * Math.cos(p.a) - dz * Math.sin(p.a)),
        v = dx * Math.sin(p.a) + dz * Math.cos(p.a);
      if (
        (u < p.w + 0.45 && Math.abs(v) < p.w * 0.93 + 0.42) ||
        (u < p.w * 0.46 + 0.3 && v > 0 && v < p.w * 0.85 + 2.12)
      )
        return 5 * p.tiers + 4;
    }
    if (Math.abs(z - cz - 39) < 2 && Math.abs(x - cx) < 10)
      return Math.abs(Math.abs(x - cx) - 6) < 1 ? 14 : 0;
  }
  return 0;
}
export function airFloor(x, z, h) {
  const r = distance(x, z);
  if (atDock(x, z)) return deckY + 0.9;
  if (r > 110) return h;
  const u = Math.min(1, (110 - r) / 40);
  let top = deckY + 1.16;
  if (r > 21 && r < 31) {
    const a = Math.atan2(x - cx, z - cz);
    top = Math.max(
      top,
      deckY + 9.3 * Math.max(0, 1 - Math.hypot(r - 26, Math.cos(8 * a) * 3.25) / 4.5),
    );
  }
  if (r > 23 && r < 62) {
    for (const p of towers)
      top = Math.max(
        top,
        deckY +
          (5 * p.tiers + 5) *
            Math.min(1, Math.max(0, (p.w + 12 - Math.hypot(x - p.x, z - p.z)) / 7)),
      );
    top = Math.max(
      top,
      deckY +
        17 *
          Math.min(
            1,
            Math.max(0, (8 - Math.hypot(Math.max(0, Math.abs(x - cx) - 9), z - cz - 39)) / 5),
          ),
    );
  }
  return Math.max(h, h + (top - h) * u * u * (3 - 2 * u));
}
export const intermission = 20;
const live = [
  {
    id: "Hoops",
    title: "鸡你太美 · 篮球舞",
    duration: 31,
    start: 0,
    length: 31,
    licensed: true,
    accents: [5.8, 10.6, 15.8, 20.6, 25.8],
  },
  {
    id: "Kua",
    title: "朝你大胯捏一把",
    duration: 165.96,
    start: 0,
    length: 165.96,
    licensed: true,
    accents: [
      9.6, 16.4, 24.6, 33, 41, 47.9, 52.2, 58, 65.3, 70.5, 75.4, 82.8, 89.5, 95.1, 103.6, 110.3,
      117.8, 126, 132.7, 140.4, 144.6, 150, 155.7, 160.3,
    ],
  },
];
export const program = [...list, ...live].map((d, i) => ({
  ...d,
  ...cues[d.id],
  clip: "Fest" + String(i + 1).padStart(2, "0"),
}));
export const period = program.reduce((a, b) => a + b.length + intermission, 0);
export function highlight(song, time) {
  const hit = song.accents.find((t) => time >= t - 1.65 && time < t + 2.35);
  if (hit === undefined) return null;
  const phase = (time - hit + 1.65) / 4;
  return {
    phase,
    hit,
    weight: Math.min(1, phase * 3.8, (1 - phase) * 3.8),
    burst: Math.max(0, time - hit),
  };
}
export function score(clock, duel) {
  let start = duel ? program.findIndex((s) => s.clip === duel.clip) : 0;
  if (start < 0) start = 0;
  let time = duel ? Math.max(0, clock - duel.start) : clock;
  time = ((time % period) + period) % period;
  for (let n = 0; n < program.length; n++) {
    const i = (start + n) % program.length,
      song = program[i],
      next = program[(i + 1) % program.length];
    if (time < song.length) return { song, next, time };
    time -= song.length;
    if (time < intermission) return { song, next, time, rest: Math.ceil(intermission - time) };
    time -= intermission;
  }
  return { song: program[start], next: program[(start + 1) % program.length], time: 0 };
}
export const teams = ["云鹤", "流霞", "青霄"],
  forms = ["雁行", "扇面", "双列"];
const riders = ["tang", "yu", "keqing", "riko", "cord"];
export function place(team, seat, form) {
  const x = cx + (team - 1) * 12,
    z = cz + (team === 1 ? 3 : 0);
  if (seat < 0)
    return { x: x + [0, -2.75, 2.75, -4.9, 4.9][-seat - 1], z: z + (seat >= -3 ? 3.1 : 5.9) };
  const side = seat % 2 ? -1 : 1,
    rank = Math.ceil(seat / 2);
  const [dx, dz] = [
    [side * rank * 2.3, -rank * 2.25],
    [side * rank * 2.4, -rank * rank * 0.62],
    [seat < 3 ? (seat === 0 ? 0 : side * 3.5) : side * 1.8, seat < 3 ? 0 : -3.1],
  ][form];
  return { x: x + dx, z: z + dz };
}
export function contest() {
  let joined = null,
    form = 0,
    key,
    current,
    near = false;
  let solo,
    localDuel,
    seen,
    now = 0,
    profile;
  const stop = () => {
    solo = null;
    joined = null;
  };
  function prepare(pos, clock, residents, peers, walking) {
    const id = "nifun-formation-" + (residents?.id || "local");
    if (key !== id) {
      key = id;
      try {
        form = Number(localStorage.getItem(key)) || 0;
        if (!forms[form]) form = 0;
      } catch {
        form = 0;
      }
    }
    now = clock;
    profile = residents;
    const d = distance(pos.x, pos.z);
    near = walking && onDeck(pos.x, pos.y, pos.z) && d < 22;
    if (solo && (!walking || clock - solo.start >= solo.song.length)) stop();
    if (solo) {
      const { song, start } = solo,
        time = clock - start;
      current = {
        song,
        time,
        next: song,
        show: highlight(song, time),
        volume: 1,
        team: 1,
        occupied: new Set(),
      };
      return null;
    }
    if (d > 85 || Math.abs(pos.y - deckY) > 34) {
      stop();
      current = null;
      near = false;
      return null;
    }
    const duel = residents?.duel ?? localDuel;
    const { song, time, next, rest } = score(clock, duel);
    if (rest) stop();
    const lead = duel && clock - duel.start < song.length && !rest && duel.clip === song.clip;
    if (duel && seen !== duel.start) {
      seen = duel.start;
      const me = residents?.id ?? "local",
        slot = duel.dancers?.indexOf(me) ?? -1;
      if (lead && near && (duel.leader === me || slot >= 0)) {
        const row = Math.floor(slot / 12),
          col = slot % 12;
        joined =
          duel.leader === me
            ? { team: 1, x: cx, z: cz + 6.1, lead: true }
            : {
                team: 1,
                x: cx + (col % 2 ? 1 : -1) * (1 + Math.floor(col / 2)) * 2.38,
                z: cz + 6 + row * 2.6,
                sync: true,
              };
        pos.x = joined.x;
        pos.z = joined.z;
      }
    }
    if (!near) stop();
    const team = joined?.team ?? Math.max(0, Math.min(2, Math.round((pos.x - cx) / 12) + 1));
    const crowd = [];
    const count = Math.min(
      15,
      population(residents?.prefs ?? defaultCrowd, residents?.shared ?? 0),
    );
    const occupied = new Set();
    for (const player of peers?.values() ?? []) {
      const p = player.pose;
      if (!p || Math.abs(p.y - deckY) > 2) continue;
      for (let slot = -1; slot >= -5; slot--) {
        const q = place(team, slot, form);
        if (Math.hypot(q.x - p.x, q.z - p.z) < 1.5) occupied.add(slot);
      }
    }
    current = {
      song,
      time,
      next,
      team,
      rest,
      show: rest ? null : highlight(song, time),
      occupied,
      volume: rest
        ? 0
        : Math.max(0, Math.min(1, (56 - d) / 28)) * Math.max(0, 1 - Math.abs(pos.y - deckY) / 23),
    };
    for (let i = 0; i < count; i++) {
      const lane = [1, 0, 2][i % 3],
        seat = Math.floor(i / 3);
      const slot = place(lane, seat, lane === joined?.team ? form : lane);
      const idle = rest ? { angle: 0, time: time % 5 } : null;
      if (idle) {
        if (seat === 0) {
          idle.angle = 0;
          idle.clip = lane === 2 ? "DanceB" : "DanceA";
        } else {
          const other = place(lane, seat % 2 ? seat + 1 : seat - 1, lane);
          idle.angle = Math.atan2(other.x - slot.x, other.z - slot.z);
          idle.clip = ["Idle_A", "Bye", "IdleC", "Cutepose", "IdleB"][Math.floor(time / 5 + i) % 5];
        }
      }
      crowd.push({
        id: "dance-" + i,
        npc: true,
        festival: true,
        name: teams[lane],
        pose: {
          ...slot,
          y: deckY,
          ground: deckY,
          rider: riders[(seat + lane * 2) % 5],
          beast: "cloud",
          npc: true,
          clip: song.clip,
          time,
          phase: 0,
          state: "walk",
          speed: 0,
          forward: 0,
          right: 0,
          bank: 0,
          climb: 0,
          run: false,
          angle: 0,
          ...idle,
        },
      });
    }
    return crowd;
  }
  return {
    prepare,
    challenge(clip) {
      const song = program.find((s) => s.clip === clip);
      if (!song) return false;
      stop();
      if (near) {
        if (!profile?.challenge?.(clip))
          localDuel = { clip, start: now, leader: profile?.id ?? "local" };
      } else {
        solo = { song, start: now };
        joined = { team: 1, solo: true };
        current = { song, time: 0, next: song, team: 1, occupied: new Set(), volume: 1 };
      }
      return true;
    },
    stop,
    get active() {
      return joined;
    },
    get track() {
      return current;
    },
    get prompt() {
      return (near || solo) && current
        ? {
            title: current.rest ? "下一场 · " + current.next.title : current.song.title,
            solo: !!solo,
            rest: current.rest,
            team: teams[current.team],
            form: forms[form],
            joined: !!joined,
            full: current.occupied.size === 5,
            custom: !!current.song.bpm && !current.song.licensed,
            show: !!current.show,
          }
        : null;
    },
    toggle() {
      if (joined) {
        stop();
        return null;
      }
      if (!near || !current || current.rest) return null;
      const seat = [-1, -2, -3, -4, -5].find((s) => !current.occupied.has(s));
      if (!seat) return null;
      joined = { team: current.team, ...place(current.team, seat, form) };
      try {
        localStorage.setItem(key, String(form));
      } catch {
        /* private session */
      }
      return joined;
    },
    change() {
      if (!joined) return;
      form = (form + 1) % forms.length;
      try {
        localStorage.setItem(key, String(form));
      } catch {
        /* private session */
      }
    },
  };
}
