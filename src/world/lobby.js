import { fixedMount, mountTitle } from "./roster.js";
import { defaultCrowd, lifetime, validCrowd } from "./population.js";
import { journeyId } from "../metrics.js";
import { movesFor } from "./moves.js";
const labels = new Map(
  Object.values(movesFor("cord"))
    .flat()
    .map(([clip, text]) => [clip, text]),
);
export const nickname = (p) => p.name || "旅人" + p.id.slice(-5).toUpperCase();
export function activity(p) {
  if (!p) return "入场中";
  if (p.touring) return "巡游";
  if (p.state === "launch") return "起飞";
  if (p.state === "land") return "降落";
  if (p.phase && fixedMount[p.rider]) return "乘" + mountTitle[fixedMount[p.rider]];
  if (p.phase)
    return ["yu", "tang"].includes(p.rider) ? (p.beast === "cloud" ? "乘白龙" : "乘魔龙") : "御剑";
  if (/^Fest/.test(p.clip)) return "比舞";
  if (/^Run/.test(p.clip)) return "奔跑";
  if (/^Walk/.test(p.clip)) return "步行";
  return p.clip === "Jump" ? "跳跃" : labels.get(p.clip) || "驻足";
}
function token() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
}
function local(k, fallback) {
  try {
    let value = localStorage.getItem(k);
    if (value === null) localStorage.setItem(k, (value = fallback));
    return value;
  } catch {
    return fallback;
  }
}
export function expireBrowser(storage, now) {
  const stale = Number(storage.getItem("nifun-garden-seen") ?? now) <= now - lifetime;
  if (stale) storage.removeItem("nifun-garden-key");
  for (let i = storage.length - 1; i >= 0; i--) {
    const k = storage.key(i);
    const id = /^nifun-(?:name|seen)-([0-9a-f]{10})$/.exec(k)?.[1];
    if (!id) continue;
    const seen = "nifun-seen-" + id;
    if (stale || Number(storage.getItem(seen) ?? now) <= now - lifetime) {
      storage.removeItem("nifun-name-" + id);
      storage.removeItem(seen);
    } else if (!storage.getItem(seen)) storage.setItem(seen, String(now));
  }
  storage.setItem("nifun-garden-seen", String(now));
}
const round = (n) => Math.round(n * 1000) / 1000;
function packet({ acoustics: a, state, touring }, rider, beast) {
  return {
    op: "pose",
    x: round(a.pos.x),
    y: round(a.pos.y),
    z: round(a.pos.z),
    ground: round(a.ground),
    angle: round(Math.atan2(Math.sin(a.angle), Math.cos(a.angle))),
    phase: round(a.phase),
    speed: round(a.speed),
    forward: round(a.forward),
    right: round(a.right),
    climb: round(a.climb),
    bank: round(a.bank),
    time: round(a.time),
    clip: a.clip,
    run: a.run,
    rider,
    beast,
    state,
    touring,
  };
}
function update(player, pose, now) {
  if (!pose) return;
  const prev = player.pose;
  if (prev && Math.hypot(prev.x - pose.x, prev.z - pose.z, prev.y - pose.y) > 14) player.path = [];
  const last = player.path.at(-1);
  if (!last || Math.hypot(last.x - pose.x, last.z - pose.z, last.y - pose.y) > 0.14) {
    player.path.push({ x: pose.x, y: pose.y, z: pose.z, t: now });
    if (player.path.length > 150) player.path.shift();
  }
  player.pose = pose;
  player.at = now;
}
export function joinWorld(report, spawn, message) {
  const page = token(),
    peers = new Map();
  let key,
    ws,
    retry,
    slot,
    me,
    finished = false,
    delay = 750,
    lastSent = -Infinity,
    lastHUD = -Infinity,
    first = true;
  let status = "连接中",
    lastSeen = 0;
  const residents = {
    prefs: defaultCrowd,
    shared: 0,
    seed: 0,
    offset: Date.now() - performance.now(),
    ready: false,
    challenge: (clip) => !!me && send({ op: "duel", clip }),
  };
  function touch() {
    lastSeen = Date.now();
    try {
      localStorage.setItem("nifun-garden-seen", String(lastSeen));
      localStorage.setItem("nifun-seen-" + me.id, String(lastSeen));
    } catch {
      /* private session */
    }
  }
  const offline = { id: "local", path: [], name: "我" };
  const refresh = (tags = []) =>
    report({ status, me, offline, residents, others: [...peers.values()], tags });
  const send = (m) => {
    if (ws?.readyState === 1 && ws.bufferedAmount < 32768) {
      ws.send(JSON.stringify(m));
      return true;
    }
    return false;
  };
  function receive({ data }) {
    const m = JSON.parse(data);
    if (m.op === "welcome") {
      residents.duel = m.duel;
      slot = m.slot;
      residents.prefs = m.prefs ?? defaultCrowd;
      residents.shared = m.shared ?? 0;
      residents.offset = (m.clock ?? Date.now()) - performance.now();
      residents.id = m.id;
      residents.seed = parseInt(m.id.slice(-6), 16) % 997;
      residents.ready = true;
      status = "在线";
      delay = 750;
      me = { id: m.id, name: local("nifun-name-" + m.id, ""), path: [] };
      touch();
      if (me.name) send({ op: "name", name: me.name });
      if (first) {
        spawn(m.spot);
        first = false;
      }
      lastSent = -Infinity;
    } else if (m.op === "duel") residents.duel = m.duel;
    else if (m.op === "settings") residents.prefs = m.prefs;
    else if (m.op === "population") residents.shared = m.shared;
    else if (m.op === "chat" || m.op === "notice") {
      message(m);
      return;
    } else if (m.op === "leave") peers.delete(m.id);
    const now = performance.now();
    for (const { id, name, pose } of m.rows || [m.data].filter(Boolean)) {
      if (id === me?.id) {
        me.name = name;
        continue;
      }
      const peer = peers.get(id) || { id, path: [] };
      peer.name = name;
      update(peer, pose, now);
      peers.set(id, peer);
    }
    if (m.op !== "frames") refresh();
  }
  function connect() {
    if (finished) return;
    ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/garden/world",
    );
    ws.onopen = () => send({ op: "join", key, page, slot, journey: journeyId() });
    ws.onmessage = receive;
    ws.onclose = (e) => {
      peers.clear();
      me = null;
      residents.shared = 0;
      residents.ready = true;
      if (finished) return;
      status = e.code === 1013 ? "已满 · 重试中" : "断线重连中";
      refresh();
      retry = setTimeout(connect, delay + Math.random() * 350);
      delay = Math.min(delay * 2, 12000);
    };
  }
  const start = () => {
    try {
      expireBrowser(localStorage, Date.now());
    } catch {
      /* private session */
    }
    key = local("nifun-garden-key", token());
    connect();
  };
  if (navigator.locks)
    navigator.locks.request("nifun-garden-init", start).catch(() => {
      if (!ws) start();
    });
  else start();
  refresh();
  return {
    peers,
    residents,
    settings(p) {
      return !!me && validCrowd(p) && send({ op: "settings", ...p });
    },
    rename(name) {
      if (!me || !send({ op: "name", name })) return false;
      me.name = name;
      try {
        localStorage.setItem("nifun-name-" + me.id, name);
      } catch {
        /* Private session */
      }
      refresh();
      return true;
    },
    chat(text) {
      return !!me && send({ op: "chat", text });
    },
    tick(frame, rider, beast, now) {
      if (!frame.acoustics) return;
      if (!me) {
        if (now - lastHUD > 100) {
          lastHUD = now;
          update(offline, packet(frame, rider, beast), now);
          refresh(frame.tags);
        }
        return;
      }
      if (Date.now() - lastSeen > 3600000) touch();
      if (now - lastSent >= 66) {
        const pose = packet(frame, rider, beast);
        const old = me.pose;
        if (
          !old ||
          pose.speed > 0.01 ||
          pose.clip === "Jump" ||
          pose.phase ||
          now - lastSent > 1000 ||
          ["clip", "x", "y", "z", "angle", "state", "rider", "beast", "run", "touring"].some(
            (k) => pose[k] !== old[k],
          )
        ) {
          if (send(pose)) {
            update(me, pose, now);
            lastSent = now;
          }
        }
      }
      if (now - lastHUD > 75) {
        lastHUD = now;
        refresh(frame.tags);
      }
    },
    close() {
      finished = true;
      clearTimeout(retry);
      if (ws) {
        ws.onmessage = null;
        ws.onopen = null;
        ws.close();
      }
      peers.clear();
    },
  };
}
