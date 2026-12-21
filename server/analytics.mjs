import { isIP } from "node:net";
import { actions, pages } from "../src/metrics.js";
const validJourney = (id) => typeof id === "string" && /^[0-9a-f]{32}$/.test(id);
export function visitorIP(req) {
  const peer = req.socket.remoteAddress?.replace(/^::ffff:/, "");
  const ip = peer === "127.0.0.1" || peer === "::1" ? req.headers["x-garden-ip"] : peer;
  return typeof ip === "string" && isIP(ip) && ip !== "127.0.0.1" && ip !== "::1" ? ip : "";
}
const day = 86400000;
const today = () => Math.floor((Date.now() + 8 * 3600000) / day);
function resolveTarget(target, catalog) {
  if (target === "view") return "";
  if (Object.hasOwn(actions, target)) return actions[target];
  const [, kind, id] = /^(service|books|movies|web|open):([a-z0-9-]{1,60})$/.exec(target) || [];
  if (!kind) return;
  const data = catalog();
  if (kind === "service") {
    const s = data.services.find((item) => item.id === id);
    if (s) return "服务 · " + s.name;
  } else if (/^\d{1,3}$/.test(id)) {
    const name = data[kind === "open" ? "web" : kind][Number(id)]?.[0];
    if (name)
      return { open: "访问网址", web: "网址", books: "书籍", movies: "影视" }[kind] + " · " + name;
  }
}
export function analytics(db, catalog) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS garden_trails(sid TEXT PRIMARY KEY,ip TEXT DEFAULT '',city TEXT DEFAULT '',id TEXT DEFAULT '',name TEXT DEFAULT '',updated INTEGER);
 CREATE TABLE IF NOT EXISTS garden_steps(sid TEXT,seq INTEGER,received INTEGER,at INTEGER,page TEXT,target TEXT,label TEXT,PRIMARY KEY(sid,seq));
 CREATE INDEX IF NOT EXISTS garden_steps_time ON garden_steps(received);
 CREATE INDEX IF NOT EXISTS garden_trails_time ON garden_trails(updated);
 CREATE TABLE IF NOT EXISTS garden_events(day INTEGER,page TEXT,target TEXT,label TEXT,hits INTEGER,PRIMARY KEY(day,page,target,label));
 CREATE TABLE IF NOT EXISTS garden_visits(day INTEGER,id TEXT,name TEXT,first INTEGER,last INTEGER,visits INTEGER,PRIMARY KEY(day,id));
 `);
  const record = db.prepare(
    "INSERT INTO garden_events VALUES(?,?,?,?,1) ON CONFLICT(day,page,target,label) DO UPDATE SET hits=hits+1",
  );
  const enter = db.prepare(
    "INSERT INTO garden_visits VALUES(?,?,?,?,?,?) ON CONFLICT(day,id) DO UPDATE SET name=excluded.name,last=excluded.last,visits=visits+excluded.visits",
  );
  const step = db.prepare("INSERT OR IGNORE INTO garden_steps VALUES(?,?,?,?,?,?,?)");
  const session = db.prepare(
    "INSERT INTO garden_trails(sid,ip,updated) VALUES(?,?,?) ON CONFLICT(sid) DO UPDATE SET updated=excluded.updated,ip=CASE WHEN ip='' THEN excluded.ip ELSE ip END",
  );
  const locate = db.prepare(
    "INSERT INTO garden_trails(sid,city,updated) VALUES(?,?,?) ON CONFLICT(sid) DO UPDATE SET city=excluded.city",
  );
  const rider = db.prepare(
    "INSERT INTO garden_trails(sid,id,name,updated) VALUES(?,?,?,?) ON CONFLICT(sid) DO UPDATE SET id=excluded.id,name=excluded.name",
  );
  const cutoff = () => (today() - 6) * day - 8 * 3600000;
  const cleanup = () => {
    db.prepare("DELETE FROM garden_steps WHERE received<?").run(cutoff());
    db.prepare("DELETE FROM garden_trails WHERE updated<?").run(cutoff());
    db.prepare("DELETE FROM garden_events WHERE day<?").run(today() - 89);
    db.prepare("DELETE FROM garden_visits WHERE day<?").run(today() - 89);
  };
  cleanup();
  const recent = new Map();
  const online = new Map();
  // Only count a socket after its first validated movement frame. A transient
  // reconnect of the same tab does not create a second visit.
  function player(p, page, entering, journey) {
    const now = Date.now(),
      previous = recent.get(p.id);
    const fresh = entering && (!previous || previous.page !== page || now - previous.time > 120000);
    recent.set(p.id, { page, time: now });
    online.set(p.id, page);
    if (recent.size > 2048) recent.delete(recent.keys().next().value);
    if (validJourney(journey)) rider.run(journey, p.id, p.name, now);
    enter.run(today(), p.id, p.name, now, now, Number(fresh));
  }
  function leave(p, page) {
    if (online.get(p.id) !== page) return;
    if (db.isOpen) player(p, page, false);
    online.delete(p.id);
  }
  let allowance = 300,
    stamp = Date.now();
  function event(input, ip = "") {
    const now = Date.now();
    allowance = Math.min(300, allowance + Math.max(0, now - stamp) * 0.12);
    stamp = now;
    if (allowance < 1) return 429;
    allowance--;
    const { page, target, journey, seq, at, city, detail } = input ?? {};
    if (target === "location") {
      if (
        !validJourney(journey) ||
        typeof city !== "string" ||
        !/^\p{L}[\p{L}\p{M} .’'·-]{0,47}$/u.test(city)
      )
        return 400;
      locate.run(journey, city.trim(), now);
      return 200;
    }
    if (
      typeof page !== "string" ||
      !Object.hasOwn(pages, page) ||
      typeof target !== "string" ||
      target.length > 76
    )
      return 400;
    const label = resolveTarget(target, catalog);
    if (label === undefined) return 400;
    if (journey !== undefined) {
      if (!validJourney(journey) || !Number.isSafeInteger(seq) || seq < 1 || seq > 10000000)
        return 400;
      const timestamp = Number.isSafeInteger(at) && Math.abs(at - now) < 120000 ? at : now;
      const sub =
        typeof detail === "string" &&
        detail.startsWith(page + "/") &&
        Object.hasOwn(actions, detail)
          ? actions[detail]
          : "";
      if (!step.run(journey, seq, now, timestamp, page, target, label || sub).changes) return 200;
      session.run(journey, ip, now);
    }
    record.run(today(), page, target, label);
    return 200;
  }
  function report(days) {
    const since = today() - days + 1;
    const players = db
      .prepare(
        "SELECT id,name,visits,last FROM (SELECT id,name,SUM(visits) OVER(PARTITION BY id) AS visits,last,ROW_NUMBER() OVER(PARTITION BY id ORDER BY last DESC) AS n FROM garden_visits WHERE day>=?) WHERE n=1 ORDER BY last DESC",
      )
      .all(since);
    const events = db
      .prepare(
        "SELECT page,label,target,SUM(hits) AS hits FROM garden_events WHERE day>=? GROUP BY page,target,label ORDER BY hits DESC",
      )
      .all(since);
    return { days, players: players.map((p) => ({ ...p, online: online.has(p.id) })), events };
  }
  function trails(params) {
    const sid = params.get("sid");
    const offset = Math.max(0, Math.min(10000000, parseInt(params.get("offset"), 10) || 0));
    if (sid !== null) {
      if (!validJourney(sid)) return { rows: [] };
      const rows = db
        .prepare(
          "SELECT seq,at,page,target,label FROM garden_steps WHERE sid=? AND received>=? ORDER BY seq LIMIT 101 OFFSET ?",
        )
        .all(sid, cutoff(), offset);
      return { rows: rows.slice(0, 100), more: rows.length > 100 };
    }
    const from = params.get("days") === "1" ? cutoff() + 6 * day : cutoff();
    const q = (params.get("q") || "").trim().toLowerCase().slice(0, 64);
    const rows = db
      .prepare(
        `WITH recent AS (
      SELECT * FROM garden_trails t WHERE updated>=?
      AND instr(lower(city||' '||ip||' '||id||' '||name),?)>0
      AND EXISTS (SELECT 1 FROM garden_steps s WHERE s.sid=t.sid AND s.received>=?)
      ORDER BY updated DESC,sid LIMIT 16 OFFSET ?)
      SELECT t.*,count(*) AS steps,min(s.at) AS first,max(s.at) AS last
      FROM recent t JOIN garden_steps s ON t.sid=s.sid WHERE s.received>=?
      GROUP BY t.sid ORDER BY t.updated DESC,t.sid`,
      )
      .all(from, q, cutoff(), offset, cutoff());
    return { rows: rows.slice(0, 15), more: rows.length > 15 };
  }
  return { event, report, player, leave, cleanup, trails };
}
