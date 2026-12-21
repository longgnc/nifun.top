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
  assert.deepEqual(current.books, old.books);
  assert.deepEqual(current.movies, old.movies);
  assert.equal(current.web[0][0], old.web[0][0]);
  assert.equal(current.version, old.version + 1);
});
