import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { WebSocket } from "ws";
import { attachWorld } from "./world.mjs";
const origin = "http://localhost";
const nonce = () => randomBytes(16).toString("hex");
async function room(t) {
  const server = createServer();
  attachWorld(server, origin);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "ws://127.0.0.1:" + server.address().port + "/api/garden/world";
  const sockets = [];
  t.after(() => {
    sockets.forEach((s) => s.terminate());
    server.close();
  });
  async function join(key = nonce(), page = nonce(), slot) {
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
    send({ op: "join", key, page, slot });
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
