import { actions, pages } from "../src/metrics.js";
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
 CREATE TABLE IF NOT EXISTS garden_events(day INTEGER,page TEXT,target TEXT,label TEXT,hits INTEGER,PRIMARY KEY(day,page,target,label));
 CREATE TABLE IF NOT EXISTS garden_visits(day INTEGER,id TEXT,name TEXT,first INTEGER,last INTEGER,visits INTEGER,PRIMARY KEY(day,id));
 `);
  const record = db.prepare(
    "INSERT INTO garden_events VALUES(?,?,?,?,1) ON CONFLICT(day,page,target,label) DO UPDATE SET hits=hits+1",
  );
  const enter = db.prepare(
    "INSERT INTO garden_visits VALUES(?,?,?,?,?,?) ON CONFLICT(day,id) DO UPDATE SET name=excluded.name,last=excluded.last,visits=visits+excluded.visits",
  );
  const cleanup = () => {
    db.prepare("DELETE FROM garden_events WHERE day<?").run(today() - 89);
    db.prepare("DELETE FROM garden_visits WHERE day<?").run(today() - 89);
  };
  cleanup();
  const recent = new Map();
  const online = new Map();
  // Only count a socket after its first validated movement frame. A transient
  // reconnect of the same tab does not create a second visit.
  function player(p, page, entering) {
    const now = Date.now(),
      previous = recent.get(p.id);
    const fresh = entering && (!previous || previous.page !== page || now - previous.time > 120000);
    recent.set(p.id, { page, time: now });
    online.set(p.id, page);
    if (recent.size > 2048) recent.delete(recent.keys().next().value);
    enter.run(today(), p.id, p.name, now, now, Number(fresh));
  }
  function leave(p, page) {
    if (online.get(p.id) !== page) return;
    if (db.isOpen) player(p, page, false);
    online.delete(p.id);
  }
  let allowance = 300,
    stamp = Date.now();
  function event(input) {
    const now = Date.now();
    allowance = Math.min(300, allowance + Math.max(0, now - stamp) * 0.12);
    stamp = now;
    if (allowance < 1) return 429;
    allowance--;
    const { page, target } = input ?? {};
    if (
      typeof page !== "string" ||
      !Object.hasOwn(pages, page) ||
      typeof target !== "string" ||
      target.length > 76
    )
      return 400;
    const label = resolveTarget(target, catalog);
    if (label === undefined) return 400;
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
  return { event, report, player, leave, cleanup };
}
