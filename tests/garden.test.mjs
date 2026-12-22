import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gardenServer, credentials } from "../server/index.mjs";

test("收藏管理的权限、排序、并发保护和重启持久化", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "garden-"));
  const password = randomBytes(32).toString("hex");
  const origin = "https://nifun.top";
  let api;
  const start = async () => {
    api = gardenServer({
      file: join(dir, "test.sqlite"),
      origin,
      account: await credentials("tester", password),
    });
    await new Promise((resolve) => api.listen(0, "127.0.0.1", resolve));
  };
  const stop = () => new Promise((resolve) => api.close(resolve));
  t.after(async () => {
    await stop();
    rmSync(dir, { recursive: true });
  });
  await start();
  let cookie = "";
  const request = (path, method = "GET", data, site = origin) =>
    fetch("http://127.0.0.1:" + api.address().port + "/api/garden/" + path, {
      method,
      headers: { "Content-Type": "application/json", Origin: site, Cookie: cookie },
      body: JSON.stringify(data),
    });
  const old = await (await request("library")).json();
  assert.equal(old.books[0][0], "三体");
  assert.equal((await request("library", "PUT", old)).status, 401);
  assert.equal(
    (await request("login", "POST", { password }, "https://invalid.example")).status,
    403,
  );
  assert.equal(
    (await request("login", "POST", { username: "tester", password: "invalid" })).status,
    401,
  );
  assert.equal((await request("login", "POST", { username: "other", password })).status, 401);
  assert.equal((await request("login", "POST", { password })).status, 401);
  const login = await request("login", "POST", { username: "tester", password });
  const header = login.headers.get("set-cookie");
  for (const flag of ["HttpOnly", "SameSite=Strict", "Secure"]) assert.ok(header.includes(flag));
  cookie = header.split(";")[0];
  assert.equal(
    (await request("library", "PUT", { ...old, web: [["bad", "javascript:void(0)"]] })).status,
    400,
  );
  assert.equal((await request("library", "PUT", { ...old, books: [["", ""]] })).status, 400);
  assert.equal(old.game.fullscreen, "page");
  assert.equal(old.game.lighting, "theme");
  for (const invalid of [
    { fullscreen: "invalid" },
    { lighting: false },
    { stageCamera: 1 },
    { dayPercent: 19 },
    { dayPercent: 81 },
    { cycleMinutes: 1 },
    { cycleMinutes: 5.2 },
    { cycleMinutes: 1441 },
  ]) {
    const bad = { ...old, game: { ...old.game, ...invalid } };
    assert.equal((await request("library", "PUT", bad)).status, 400);
  }
  old.game = {
    fullscreen: "screen",
    lighting: "cycle",
    stageCamera: false,
    dayPercent: 70,
    cycleMinutes: 15,
  };
  old.books.unshift(["新书", "作者"]);
  old.movies.pop();
  old.web.reverse();
  const saved = await request("library", "PUT", old);
  assert.equal(saved.status, 200);
  assert.equal((await request("library", "PUT", old)).status, 409);
  await request("logout", "POST", {});
  assert.equal((await request("library", "PUT", old)).status, 401);
  await stop();
  await start();
  const current = await (await request("library")).json();
  assert.deepEqual(current.game, old.game);
  assert.deepEqual(current.books, old.books);
  assert.deepEqual(current.movies, old.movies);
  assert.equal(current.web[0][0], old.web[0][0]);
  assert.equal(current.version, old.version + 1);
});
test("服务和收藏显隐、访问权限、点击统计与恢复展示", async (t) => {
  const origin = "http://127.0.0.1",
    password = randomBytes(30).toString("hex");
  const server = gardenServer({
    file: ":memory:",
    origin,
    account: await credentials("qa", password),
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  let cookie = "";
  const req = (path, method = "GET", data, site = origin) =>
    fetch(origin + ":" + server.address().port + "/api/garden/" + path, {
      method,
      headers: { Origin: site, "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify(data),
    });
  assert.equal((await req("manage")).status, 401);
  assert.equal((await req("stats?days=90")).status, 401);
  assert.equal((await req("trails", "POST", {})).status, 401);
  const login = await req("login", "POST", { username: "qa", password });
  cookie = login.headers.get("set-cookie").split(";")[0];
  const model = await (await req("manage")).json();
  assert.equal(model.services.filter((s) => s.home).length, 12);
  assert.equal(model.services.filter((s) => s.group === "推荐应用").length, 3);
  assert.equal(model.services.find((s) => s.id === "album").group, "影音与相册");
  const extra = {
    id: "test",
    name: "工作站",
    group: "工作",
    url: "javascript:void(0)",
    home: true,
    visible: true,
    icon: "link",
  };
  model.services.push(extra);
  assert.equal((await req("library", "PUT", model)).status, 400);
  extra.url = "https://example.org/test";
  model.services.find((s) => s.id === "shiji").visible = false;
  for (const k of ["web", "movies", "books"]) model[k][0][2] = false;
  const save = await req("library", "PUT", model);
  assert.equal(save.status, 200);
  const pub = await (await req("library")).json();
  assert(!JSON.stringify(pub).includes("shiji"));
  assert.equal(pub.services.at(-1).name, "工作站");
  for (const k of ["web", "movies", "books"]) assert.equal(pub[k].length, model[k].length - 1);
  const event = (target) => req("event", "POST", { target, page: "home" });
  assert.equal((await event("service:shiji")).status, 400);
  assert.equal((await event("任意搜索内容")).status, 400);
  assert.equal(
    (await req("event", "POST", { page: "home", target: "view" }, "https://example.net")).status,
    403,
  );
  for (const k of ["service:test", "service:test", "view", "web:0", "roam"])
    assert.equal((await event(k)).status, 200);
  const stats = await (await req("stats?days=30")).json();
  assert.equal(stats.days, 30);
  assert.equal(stats.players.length, 0);
  assert.equal(stats.events.find((e) => e.label === "服务 · 工作站").hits, 2);
  assert(!JSON.stringify(stats).includes("example.org"));
  const journey = "a".repeat(32);
  const post = (data) => req("event", "POST", { journey, page: "home", ip: "192.0.2.12", ...data });
  assert.equal((await post({ target: "location", city: "杭州市" })).status, 200);
  for (const [seq, target] of [
    [3, "roam"],
    [2, "theme"],
    [1, "view"],
    [2, "theme"],
  ])
    assert.equal((await post({ seq, target })).status, 200);
  assert.equal((await post({ seq: 4, target: "不能保存" })).status, 400);
  const list = await (await req("trails", "POST", { q: "杭州" })).json();
  assert.equal(list.rows.length, 1);
  assert.equal(list.rows[0].ip, "");
  assert.equal(list.rows[0].steps, 3);
  const path = await (await req("trails", "POST", { sid: journey })).json();
  assert.deepEqual(
    path.rows.map((s) => s.target),
    ["view", "theme", "roam"],
  );
  const draft = await (await req("manage")).json();
  assert.equal(draft.books[0][2], false);
  draft.services.find((s) => s.id === "shiji").visible = true;
  draft.books[0][2] = true;
  assert.equal((await req("library", "PUT", draft)).status, 200);
  const after = await (await req("library")).json();
  assert(after.services.some((s) => s.id === "shiji-admin"));
  assert.equal(after.books[0][0], "三体");
  await req("logout", "POST", {});
  assert.equal((await req("stats")).status, 401);
});
