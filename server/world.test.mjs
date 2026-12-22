import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { WebSocket } from "ws";
import { attachWorld } from "./world.mjs";
const origin = "http://localhost";
const nonce = () => randomBytes(16).toString("hex");
import { DatabaseSync } from "node:sqlite";
import { defaultCrowd, lifetime } from "../src/world/population.js";
import { analytics, visitorIP } from "./analytics.mjs";
async function room(t, db, stats) {
  const server = createServer();
  attachWorld(server, origin, db, stats);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "ws://127.0.0.1:" + server.address().port + "/api/garden/world";
  const sockets = [];
  t.after(() => {
    sockets.forEach((s) => s.terminate());
    server.close();
  });
  async function join(key = nonce(), page = nonce(), slot, journey) {
    const ws = new WebSocket(url, { origin });
    sockets.push(ws);
    const send = (m) => ws.send(JSON.stringify(m));
    const queue = [];
    ws.on("message", (data) => queue.push(JSON.parse(data)));
    async function next(op) {
      for (let i = 0; i < 200; i++) {
        const k = queue.findIndex((m) => m.op === op);
        if (k >= 0) return queue.splice(k, 1)[0];
        await new Promise((r) => setTimeout(r, 10));
      }
      throw new Error("Missing " + op);
    }
    await once(ws, "open");
    send({ op: "join", key, page, slot, journey });
    return { ws, send, next, queue, ...(await next("welcome")) };
  }
  return { join, url };
}
test("窗口独立、重新进入与断线恢复，私密标识不会发给其他玩家", async (t) => {
  const { join } = await room(t),
    key = nonce(),
    page = nonce(),
    a = await join(key),
    b = await join(key, page);
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.spot, b.spot);
  assert.deepEqual(b.rows, [{ id: a.id, name: "", pose: null }]);
  assert.equal((await a.next("enter")).data.id, b.id);
  const c = await join();
  assert.equal(c.rows.length, 2);
  a.ws.close();
  assert.equal((await b.next("leave")).id, a.id);
  const d = await join(key);
  assert.equal(d.id, a.id);
  const e = await join(key, page, b.slot);
  assert.equal(e.id, b.id);
  assert.equal(e.rows.length, 2);
});
test("动作、世界发言、限频和迟到玩家不补发聊天", async (t) => {
  const { join } = await room(t),
    a = await join(),
    b = await join();
  a.send({ op: "name", name: "落枫" });
  a.send({
    op: "pose",
    clip: "Ride",
    state: "sword",
    x: 1,
    y: 6,
    z: 0,
    angle: 0,
    ground: 0,
    forward: 1,
    right: 0,
    climb: 0,
    speed: 5,
    phase: 1,
    time: 0.2,
    bank: 0,
    rider: "yu",
    beast: "mystic",
    id: b.id,
  });
  let data = (await b.next("frames")).rows[0];
  if (!data.pose) data = (await b.next("frames")).rows[0];
  assert.equal(data.name, "落枫");
  assert.equal(data.id, a.id);
  assert.equal(data.pose.clip, "Ride");
  a.send({ op: "pose", ...data.pose, clip: "Fest22", time: 3.4, state: "walk", phase: 0 });
  const dancer = (await b.next("frames")).rows.find((p) => p.id === a.id);
  assert.equal(dancer.pose.clip, "Fest22");
  assert.equal(dancer.pose.time, 3.4);
  a.send({ op: "chat", id: b.id, text: "一起去灯市" });
  assert.deepEqual(await b.next("chat"), {
    op: "chat",
    text: "一起去灯市",
    id: a.id,
    name: "落枫",
  });
  a.send({ op: "chat", text: "again" });
  await a.next("notice");
  const c = await join();
  assert.equal(JSON.stringify(c.rows).includes("灯市"), false);
  assert.equal(c.queue.length, 0);
  b.send({ op: "pose", ...data.pose, clip: "constructor" });
  assert.equal((await once(b.ws, "close"))[0], 1008);
});
test("拒绝跨站连接", async (t) => {
  const { url } = await room(t);
  const ws = new WebSocket(url, { origin: "https://other.example" });
  const [err] = await once(ws, "error");
  assert.match(err.message, /403/);
});
test("NPC 按窗口 ID 保存和校验，公开人数不累加，退出时回收", async (t) => {
  const { join } = await room(t),
    key = nonce(),
    a = await join(key),
    b = await join(key);
  assert.deepEqual(a.prefs, defaultCrowd);
  const set = (socket, count, shared, enabled = true) =>
    socket.send({ op: "settings", enabled, shared, count });
  set(a, 51, true);
  await a.next("notice");
  set(a, 4, false);
  assert.equal((await a.next("settings")).prefs.count, 4);
  assert.equal(b.queue.length, 0);
  set(a, 6, true);
  assert.equal((await b.next("population")).shared, 6);
  set(b, 3, true);
  await b.next("settings");
  const c = await join();
  assert.equal(c.shared, 6);
  a.ws.close();
  assert.equal((await c.next("population")).shared, 3);
  const d = await join(key);
  assert.equal(d.id, a.id);
  assert.equal(d.prefs.count, 6);
  assert.equal((await c.next("population")).shared, 6);
  set(d, 6, true, false);
  assert.equal((await c.next("population")).shared, 3);
  assert.ok(c.queue.every((m) => !m.prefs));
});
test("清理已过期的身份记录，保留未过期配置", async (t) => {
  const db = new DatabaseSync(":memory:");
  await room(t, db);
  const put = db.prepare(
    "INSERT INTO world_profiles(id,enabled,shared,count,seen) VALUES(?,1,0,10,?)",
  );
  put.run("old", Date.now() - lifetime);
  put.run("new", Date.now());
  await room(t, db);
  assert.deepEqual(
    db
      .prepare("SELECT id FROM world_profiles")
      .all()
      .map((r) => r.id),
    ["new"],
  );
  db.close();
});
test("统计仅记录同步过有效角色的客户端，短时重连合并，50 位 NPC 不计为玩家", async (t) => {
  const db = new DatabaseSync(":memory:"),
    stats = analytics(db, () => ({}));
  const { join } = await room(t, db, stats),
    key = nonce(),
    page = nonce();
  const journey = nonce();
  stats.event({ journey, page: "home", target: "roam", seq: 1 }, "2001:db8::1");
  const a = await join(key, page, undefined, journey),
    b = await join();
  assert(!JSON.stringify(b.rows).includes(journey));
  const paths = () => stats.trails(new URLSearchParams()).rows;
  assert.equal(paths()[0].id, "");
  assert.equal(a.prefs.count, 20);
  a.send({ op: "settings", enabled: true, count: 50, shared: true });
  assert.equal((await b.next("population")).shared, 50);
  assert.equal(stats.report(1).players.length, 0);
  const pose = {
    op: "pose",
    rider: "riko",
    beast: "cloud",
    state: "walk",
    clip: "IdleC",
    x: 0,
    y: 0,
    z: 0,
    ground: 0,
    angle: 0,
    phase: 0,
    forward: 0,
    right: 0,
    speed: 0,
    bank: 0,
    climb: 0,
    time: 0,
  };
  a.send({ op: "name", name: "白露" });
  a.send(pose);
  await b.next("frames");
  const players = () => stats.report(7).players;
  assert.equal(players().length, 1);
  assert.equal(players()[0].online, true);
  assert.equal(players()[0].name, "白露");
  assert.equal(paths()[0].id, a.id);
  assert.equal(paths()[0].name, "白露");
  a.ws.close();
  await b.next("leave");
  assert.equal(players()[0].online, false);
  const c = await join(key, page);
  assert.equal(c.prefs.count, 50);
  c.send(pose);
  await b.next("frames");
  assert.equal(players()[0].visits, 1);
  c.ws.close();
  await b.next("leave");
  const d = await join(key);
  d.send(pose);
  await b.next("frames");
  assert.equal(players()[0].visits, 2);
  db.prepare("UPDATE garden_visits SET day=0").run();
  db.exec("UPDATE garden_steps SET received=0;UPDATE garden_trails SET updated=0");
  stats.cleanup();
  for (const table of ["garden_trails", "garden_steps"])
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM " + table).get().n, 0);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM garden_visits").get().n, 0);
  d.ws.close();
  await b.next("leave");
  b.ws.close();
  await once(b.ws, "close");
  db.close();
});
test("旧版私有预设仅升级一次，显式改回 10 和其他自定义配置保持不变", async (t) => {
  const db = new DatabaseSync(":memory:");
  db.exec(
    "CREATE TABLE world_profiles(id TEXT PRIMARY KEY, enabled INTEGER, shared INTEGER, count INTEGER, seen INTEGER)",
  );
  const add = db.prepare("INSERT INTO world_profiles VALUES(?,?,?,?,?)");
  for (const [id, enabled, shared, count] of [
    ["default", 1, 0, 10],
    ["custom", 1, 0, 4],
    ["global", 1, 1, 10],
    ["off", 0, 0, 10],
  ])
    add.run(id, enabled, shared, count, Date.now());
  await room(t, db);
  const counts = () =>
    db
      .prepare("SELECT count FROM world_profiles ORDER BY rowid")
      .all()
      .map((r) => r.count);
  assert.deepEqual(counts(), [20, 4, 10, 10]);
  db.exec("UPDATE world_profiles SET count=10 WHERE id='default'");
  await room(t, db);
  assert.deepEqual(counts(), [10, 4, 10, 10]);
  db.close();
});
test("访客 IP 只使用本机代理指定的单个有效地址或直连地址", () => {
  const ip = (remoteAddress, forwarded) =>
    visitorIP({
      socket: { remoteAddress },
      headers: { "x-garden-ip": forwarded, "x-forwarded-for": "192.0.2.99" },
    });
  assert.equal(ip("::ffff:127.0.0.1", "203.0.113.7"), "203.0.113.7");
  assert.equal(ip("::1", "2001:db8::24"), "2001:db8::24");
  assert.equal(ip("127.0.0.1", "203.0.113.7, 192.0.2.99"), "");
  assert.equal(ip("127.0.0.1"), "");
  assert.equal(ip("192.0.2.7", "203.0.113.5"), "192.0.2.7");
});
test("同 IP 的会话独立，搜索、分页及乱序补报保留每一步", () => {
  const db = new DatabaseSync(":memory:");
  try {
    const stats = analytics(db, () => ({}));
    const journey = nonce(),
      ip = "203.0.113.2";
    for (let i = 104; i >= 1; i--)
      stats.event(
        { page: "tools", target: "view", detail: "tools/calculator", journey, seq: i },
        ip,
      );
    for (let i = 0; i < 16; i++)
      stats.event({ page: "services", target: "view", journey: nonce(), seq: 1 }, ip);
    stats.event({ target: "location", journey, city: "成都市" });
    const read = (opts) => stats.trails(new URLSearchParams(opts));
    assert.equal(read({ q: ip }).rows.length, 15);
    assert.equal(read({ q: ip, offset: 15 }).rows.length, 2);
    assert.equal(read({ q: "成都" }).rows[0].steps, 104);
    assert.equal(read({ sid: journey }).more, true);
    const end = read({ sid: journey, offset: 100 });
    assert.deepEqual(
      end.rows.map((s) => s.seq),
      [101, 102, 103, 104],
    );
    assert.equal(end.rows[0].label, "计算器");
    assert.equal(end.more, false);
  } finally {
    db.close();
  }
});

test("对决仅从广场发起，三端共享同一轨道、发起人和开场时间", async (t) => {
  const { join } = await room(t),
    a = await join(),
    b = await join();
  a.send({ op: "duel", clip: "Fest23" });
  assert.match((await a.next("notice")).text, /广场/);
  const pose = {
    op: "pose",
    x: 235,
    z: -16,
    y: 100,
    ground: 100,
    bank: 0,
    state: "walk",
    rider: "kun",
    beast: "cloud",
    angle: 0,
    phase: 0,
    forward: 0,
    right: 0,
    speed: 0,
    climb: 0,
    time: 0,
    clip: "IdleC",
  };
  b.send({ ...pose, rider: "queen" });
  await a.next("frames");
  a.send(pose);
  a.send({ op: "duel", clip: "Fest23" });
  const { duel } = await a.next("duel");
  assert.deepEqual(duel.dancers, [b.id]);
  assert.equal(duel.leader, a.id);
  assert.equal(duel.clip, "Fest23");
  assert.deepEqual((await b.next("duel")).duel, duel);
  assert.deepEqual((await join()).duel, duel);
  b.send({ ...pose, rider: "wukong" });
  b.send({ op: "duel", clip: "Fest24" });
  assert.equal((await a.next("duel")).duel.clip, "Fest24");
});
