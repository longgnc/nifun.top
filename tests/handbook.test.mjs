import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { credentials, gardenServer } from "../server/index.mjs";

test("手册仅管理员可直读，分享预览、并发配额、到期、撤销和重启", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "garden-manual-"));
  const file = join(dir, "test.sqlite");
  const origin = "https://nifun.top",
    username = "admin",
    password = "test-only";
  const account = await credentials(username, password);
  let api, base, cookie;
  const start = async () => {
    api = gardenServer({ file, origin, account });
    await new Promise((resolve) => api.listen(0, "127.0.0.1", resolve));
    base = "http://127.0.0.1:" + api.address().port + "/api/garden/";
    const r = await request("login", { username, password });
    cookie = r.headers.get("set-cookie").split(";")[0];
  };
  const stop = () => new Promise((resolve) => api.close(resolve));
  const request = (path, payload, admin = false, site = origin, guestCookie = "") =>
    fetch(base + path, {
      method: payload ? "POST" : "GET",
      headers: {
        Origin: site,
        "Content-Type": "application/json",
        Cookie: admin ? cookie : guestCookie,
      },
      body: JSON.stringify(payload),
    });
  const create = async (quota = 1) =>
    (await request("handbook/shares", { minutes: 1, quota }, true)).json();
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true, force: true });
  });
  await start();
  for (const path of ["handbook", "handbook/shares"])
    assert.equal((await request(path)).status, 401);
  for (const path of ["shares", "revoke"])
    assert.equal((await request("handbook/" + path, {})).status, 401);
  for (const [minutes, quota] of [
    [0, 1],
    [525601, 2],
    [1, 0],
    [1, 1.5],
    ["2", 5],
    [1, 10001],
  ])
    assert.equal((await request("handbook/shares", { minutes, quota }, true)).status, 400);
  const book = '<html><head></head><body><button id="print">打印</button>私有内容</body></html>';
  writeFileSync(join(dir, "handbook.html"), book);
  assert.equal(await (await request("handbook", undefined, true)).text(), book);
  assert.equal((await (await request("handbook/read")).text()).includes("私有内容"), false);
  const { token } = await create();
  const guest = (path, key = token) => request("handbook/" + path, { token: key });
  assert.equal(
    (await request("handbook/open", { token }, false, "https://other.example")).status,
    403,
  );
  assert.equal((await guest("open", "unknown")).status, 410);

  for (const path of ["read", "status", "open"]) {
    const response = await fetch(base + "handbook/" + path, {
      method: path === "read" ? "GET" : "POST",
      headers: { "User-Agent": "GPTBot/1.0", Origin: origin, "Content-Type": "application/json" },
      body: path === "read" ? undefined : JSON.stringify({ token }),
    });
    assert.equal(response.status, 403);
  }
  const challenge = async (key) => {
    const r = await guest("status", key);
    const info = await r.json();
    assert.deepEqual(Object.keys(info), ["id"]);
    const c = r.headers.get("set-cookie");
    assert.match(c, /HttpOnly; SameSite=Strict; Secure/);
    return { id: info.id, c: c.split(";")[0] };
  };
  const open = (key, { id, c }) => request("handbook/open", { token: key, id }, false, origin, c);
  const attempt = await challenge(token);
  assert.equal((await open(token, { id: attempt.id, c: "" })).status, 403);
  assert.equal((await guest("open")).status, 403);
  const ids = await Promise.all(Array.from({ length: 10 }, () => challenge(token)));
  const results = await Promise.all(ids.map((id) => open(token, id)));
  assert.equal(results.filter((r) => r.status === 410).length, 9);
  const success = results.find((r) => r.status === 200);
  assert.match(success.headers.get("cache-control"), /no-store/);
  const guestHtml = await success.text();
  assert.match(guestHtml, /私有内容/);
  assert.match(guestHtml, /guest-print-notice/);
  assert.doesNotMatch(guestHtml, /id="print"/);
  assert.equal((await guest("status")).status, 410);
  const stillOpen = await create(3),
    revoked = await create(),
    expired = await create();
  await request("handbook/revoke", { token: revoked.token }, true);
  const id = await challenge(stillOpen.token);
  assert.equal((await open(stillOpen.token, id)).status, 200);
  assert.equal((await open(stillOpen.token, id)).status, 403);
  await stop();
  const db = new DatabaseSync(file);
  db.prepare("UPDATE handbook_shares SET expires=? WHERE token=?").run(
    Date.now() - 1,
    expired.token,
  );
  db.close();
  await start();
  for (const key of [token, revoked.token, expired.token]) {
    assert.equal((await guest("open", key)).status, 410);
    assert.equal((await guest("status", key)).status, 410);
  }
  assert.equal((await guest("status", stillOpen.token)).status, 200);
  const { shares } = await (await request("handbook/shares", undefined, true)).json();
  assert.equal(shares.length, 4);
  assert.equal(shares.find((s) => s.token === stillOpen.token).used, 1);
  assert.equal(shares.find((s) => s.token === token).used, 1);
});
