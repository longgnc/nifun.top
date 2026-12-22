import { program, cx, cz, deckY } from "../src/world/festival.js";
import { additions } from "../src/world/roster.js";
import { createHash } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { movesFor } from "../src/world/moves.js";

import { DatabaseSync } from "node:sqlite";
import { defaultCrowd, validCrowd, lifetime } from "../src/world/population.js";
const limit = 48;
const motions = new Set([
  ...program.map((s) => s.clip),
  "IdleC",
  "Ride",
  "Jump",
  "Walk",
  "Walk_back",
  "Walk_L",
  "Walk_R",
  "Run",
  "Run_L",
  "Run_R",
  ...Object.values(movesFor("cord"))
    .flat()
    .map((a) => a[0]),
]);
const ranges = {
  x: 400,
  z: 1100,
  y: 350,
  ground: 350,
  angle: 7,
  phase: 1,
  forward: 1,
  right: 1,
  speed: 200,
  bank: 2,
  climb: 200,
  time: 600,
};
function decode(m) {
  if (
    !["tang", "yu", "cord", "riko", "keqing", ...Object.keys(additions)].includes(m.rider) ||
    !["cloud", "mystic"].includes(m.beast) ||
    !["walk", "sword", "launch", "land"].includes(m.state) ||
    !motions.has(m.clip)
  )
    return;
  const pose = {
    rider: m.rider,
    beast: m.beast,
    state: m.state,
    clip: m.clip,
    run: m.run === true,
    touring: m.touring === true,
  };
  for (const k in ranges) {
    if (!Number.isFinite(m[k]) || Math.abs(m[k]) > ranges[k]) return;
    pose[k] = m[k];
  }
  if (m.phase < 0 || m.time < 0 || m.speed < 0) return;
  return pose;
}
const validKey = (k) => typeof k === "string" && /^[0-9a-f]{32}$/.test(k);
const idFor = (key, slot) =>
  createHash("sha256")
    .update(key + ":" + slot)
    .digest("hex")
    .slice(0, 10);
export function attachWorld(server, origin, database, stats) {
  const db = database ?? new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE IF NOT EXISTS world_profiles(id TEXT PRIMARY KEY,enabled INTEGER,shared INTEGER,count INTEGER,seen INTEGER);CREATE INDEX IF NOT EXISTS world_seen ON world_profiles(seen)",
  );
  // The old client didn't distinguish explicitly selecting 10 from the initial preset.
  if (db.prepare("PRAGMA user_version").get().user_version === 0) {
    db.exec(
      "BEGIN; UPDATE world_profiles SET count=20 WHERE count=10 AND enabled=1 AND shared=0; PRAGMA user_version=1; COMMIT",
    );
  }
  const read = db.prepare("SELECT enabled,shared,count FROM world_profiles WHERE id=? AND seen>?");
  const save = db.prepare(
    "INSERT OR REPLACE INTO world_profiles(id,enabled,shared,count,seen) VALUES (?,?,?,?,?)",
  );
  const purge = db.prepare("DELETE FROM world_profiles WHERE seen<=?");
  function persist(id, p) {
    save.run(id, +p.enabled, +p.shared, p.count, Date.now());
  }
  function restore(id) {
    const row = read.get(id, Date.now() - lifetime);
    const prefs = row
      ? { enabled: !!row.enabled, shared: !!row.shared, count: row.count }
      : defaultCrowd;
    persist(id, prefs);
    return prefs;
  }
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  const players = new Map(),
    dirty = new Map();
  function send(ws, data) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 131072) return ws.terminate();
    ws.send(data);
  }
  function broadcast(packet, except) {
    const data = JSON.stringify(packet);
    for (const { ws } of players.values()) if (ws !== except) send(ws, data);
  }
  // Public residents occupy shared route slots. A new visitor never multiplies the crowd.
  let shared = 0,
    duel;
  function sync() {
    const n = Math.max(
      0,
      ...Array.from(players.values(), ({ prefs: p }) => (p.enabled && p.shared ? p.count : 0)),
    );
    if (n === shared) return;
    shared = n;
    broadcast({ op: "population", shared });
  }
  function sweep() {
    for (const [id, p] of players) persist(id, p.prefs);
    purge.run(Date.now() - lifetime);
    stats?.cleanup();
  }
  sweep();
  const cleanup = setInterval(sweep, 3600000);
  const frames = setInterval(() => {
    if (!dirty.size) return;
    broadcast({ op: "frames", rows: [...dirty.values()] });
    dirty.clear();
  }, 66);
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) {
        ws.terminate();
        continue;
      }
      ws.alive = false;
      ws.ping();
    }
  }, 15000);
  server.on("close", () => {
    clearInterval(cleanup);
    if (!database) db.close();
    clearInterval(ping);
    clearInterval(frames);
    wss.close();
  });
  server.on("upgrade", (req, socket, head) => {
    if (
      req.url !== "/api/garden/world" ||
      req.headers.origin !== origin ||
      wss.clients.size >= limit + 8
    ) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws));
  });
  wss.on("connection", (ws) => {
    let lastChallenge = 0,
      lastChat = 0,
      lastSeen = 0,
      nonce,
      journey,
      player,
      count = 0,
      windowStart = Date.now();
    ws.alive = true;
    ws.on("pong", () => {
      ws.alive = true;
    });
    ws.on("error", () => ws.terminate());
    const hello = setTimeout(() => ws.terminate(), 6500);
    ws.on("close", () => {
      clearTimeout(hello);
      if (!player || players.get(player.id)?.ws !== ws) return;
      if (db.isOpen) persist(player.id, players.get(player.id).prefs);
      if (player.pose) stats?.leave(player, nonce);
      players.delete(player.id);
      sync();
      dirty.delete(player.id);
      broadcast({ op: "leave", id: player.id });
    });
    ws.on("message", (bytes, binary) => {
      if (Date.now() - windowStart >= 1000) {
        windowStart = Date.now();
        count = 0;
      }
      if (binary || ++count > 40) return ws.close(1008);
      let m;
      try {
        m = JSON.parse(bytes.toString());
      } catch {
        return ws.close(1007);
      }
      if (!player) {
        if (m?.op !== "join" || !validKey(m.key) || !validKey(m.page)) return ws.close(1008);
        clearTimeout(hello);
        // A copied tab shares the persistent key but never the in-memory page nonce.
        let slot = Number.isInteger(m.slot) && m.slot >= 0 && m.slot < limit ? m.slot : 0;
        const previous = players.get(idFor(m.key, slot));
        if (previous?.page === m.page) {
          previous.ws.terminate();
          players.delete(previous.data.id);
          dirty.delete(previous.data.id);
        } else if (previous) {
          slot = 0;
          while (players.has(idFor(m.key, slot))) slot++;
        }
        if (players.size >= limit) return ws.close(1013, "full");
        const spots = new Set(Array.from(players.values(), (p) => p.spot));
        let spot = 0;
        while (spots.has(spot)) spot++;
        player = { id: idFor(m.key, slot), name: "", pose: null };
        nonce = m.page;
        journey = m.journey;
        const prefs = restore(player.id);
        send(
          ws,
          JSON.stringify({
            op: "welcome",
            duel,
            prefs,
            shared,
            clock: Date.now(),
            slot,
            spot,
            id: player.id,
            rows: Array.from(players.values(), (p) => p.data),
          }),
        );
        broadcast({ op: "enter", data: player });
        players.set(player.id, { ws, page: m.page, spot, data: player, prefs });
        sync();
        return;
      }
      if (players.get(player.id)?.ws !== ws) return;
      if (m?.op === "duel") {
        const p = player.pose,
          now = Date.now();
        if (
          !p ||
          p.state !== "walk" ||
          Math.abs(p.y - deckY) > 0.5 ||
          Math.hypot(p.x - cx, p.z - cz) > 22.5 ||
          !program.some((s) => s.clip === m.clip)
        )
          return send(
            ws,
            JSON.stringify({ op: "notice", text: "请在舞道大会中央广场步行发起对决" }),
          );
        if (now - lastChallenge < 1500)
          return send(ws, JSON.stringify({ op: "notice", text: "请稍候再发起对决" }));
        lastChallenge = now;
        const ensemble = p.rider === "kun" && m.clip === "Fest23";
        const dancers = [...players.values()]
          .filter(({ data }) => {
            const pose = data.pose;
            return (
              data.id !== player.id &&
              pose?.state === "walk" &&
              Math.abs(pose.y - deckY) < 0.5 &&
              Math.hypot(pose.x - cx, pose.z - cz) < 22 &&
              (ensemble || pose.clip.startsWith("Fest"))
            );
          })
          .map(({ data }) => data.id);
        duel = { clip: m.clip, start: now / 1000, leader: player.id, dancers };
        broadcast({ op: "duel", duel });
        return;
      }
      if (m?.op === "settings") {
        if (!validCrowd(m)) return send(ws, JSON.stringify({ op: "notice", text: "NPC 设置无效" }));
        const { enabled, shared, count } = m,
          prefs = { enabled, shared, count };
        persist(player.id, prefs);
        players.get(player.id).prefs = prefs;
        sync();
        send(ws, JSON.stringify({ op: "settings", prefs }));
        return;
      }
      if (m?.op === "chat") {
        const text =
          typeof m.text === "string"
            ? m.text.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").trim()
            : "";
        if (!text || [...text].length > 120)
          return send(ws, JSON.stringify({ op: "notice", text: "消息限 1 至 120 字" }));
        if (Date.now() - lastChat < 900)
          return send(ws, JSON.stringify({ op: "notice", text: "发言太快了，请稍后再发" }));
        lastChat = Date.now();
        broadcast({ op: "chat", id: player.id, name: player.name, text });
        return;
      }
      if (
        m?.op === "name" &&
        typeof m.name === "string" &&
        /^[\p{L}\p{N} ·_-]{0,12}$/u.test(m.name)
      ) {
        player.name = m.name.trim();
        if (player.pose) stats?.player(player, nonce, false, journey);
      } else if (m?.op === "pose") {
        const pose = decode(m);
        if (!pose) return ws.close(1008);
        if (!player.pose || Date.now() - lastSeen > 60000) {
          stats?.player(player, nonce, !player.pose, journey);
          lastSeen = Date.now();
        }
        player.pose = pose;
      } else return ws.close(1008);
      dirty.set(player.id, player);
    });
  });
}
