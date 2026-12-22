import { handbook } from "./handbook.mjs";
import { analytics, visitorIP } from "./analytics.mjs";
import { Buffer } from "node:buffer";
import process from "node:process";
import { attachWorld } from "./world.mjs";
import { createServer } from "node:http";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import defaults from "../src/assets/publicCollections.js";

import { seeds, validateServices, address } from "./services.mjs";
import { gameDefaults, gameSettings } from "../src/gameSettings.js";
import { published } from "../src/catalog.js";
const categories = ["books", "movies", "web"];
const derive = promisify(scrypt);
const digest = (s, salt) =>
  derive(s, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
export async function credentials(username, password) {
  const salt = randomBytes(24).toString("hex");
  return { username, salt, hash: (await digest(password, salt)).toString("hex") };
}
const random = () => randomBytes(32).toString("base64url");
const prefix = "/api/garden/";
const fail = (status, message) => {
  throw Object.assign(new Error(message), { status });
};

function validate(input) {
  const library = { services: validateServices(input?.services) };
  for (const key of categories) {
    if (!Array.isArray(input?.[key]) || input[key].length > 200) fail(400, "每个分类最多 200 条");
    library[key] = input[key].map((pair) => {
      if (
        !Array.isArray(pair) ||
        (pair.length !== 2 && (pair.length !== 3 || typeof pair[2] !== "boolean")) ||
        pair
          .slice(0, 2)
          .some(
            (x) =>
              typeof x !== "string" ||
              !x.trim() ||
              Array.from(x).some((ch) => ch.charCodeAt(0) < 32),
          )
      )
        fail(400, "请完整填写名称和详情");
      let [name, detail] = pair.slice(0, 2).map((x) => x.trim());
      if (name.length > 64 || detail.length > (key === "web" ? 1024 : 160))
        fail(400, "名称或详情过长");
      if (key === "web") detail = address(detail);
      return pair[2] === false ? [name, detail, false] : [name, detail];
    });
  }
  return library;
}
async function body(req, limit = 1048576) {
  let total = 0;
  const parts = [];
  for await (const chunk of req) {
    total += chunk.length;
    if (total > limit) fail(413, "提交的内容过大");
    parts.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString());
  } catch {
    fail(400, "格式错误");
  }
}

export function gardenServer({ file, account, origin }) {
  if (
    !account?.username ||
    !/^[a-f0-9]{48}$/.test(account.salt) ||
    !/^[a-f0-9]{64}$/.test(account.hash)
  )
    throw Error("请先初始化管理账号");
  let checking = false;
  const secure = new URL(origin).protocol === "https:";
  if (!secure && !["127.0.0.1", "localhost"].includes(new URL(origin).hostname))
    throw Error("线上管理入口必须使用 HTTPS");
  const db = new DatabaseSync(file);
  db.exec(
    "CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY, version INTEGER NOT NULL, data TEXT NOT NULL)",
  );
  const initial = Object.fromEntries(categories.map((k) => [k, defaults[k].seeds]));
  db.prepare("INSERT OR IGNORE INTO library VALUES (1, 1, ?)").run(JSON.stringify(initial));
  const read = db.prepare("SELECT data, version FROM library WHERE id = 1");
  const update = db.prepare(
    "UPDATE library SET data = ?, version = version+1 WHERE id=1 AND version=?",
  );
  function contents() {
    const row = read.get();
    return { game: gameDefaults, services: seeds, ...JSON.parse(row.data), version: row.version };
  }
  const stats = analytics(db, () => published(contents()));
  const manual = handbook(db, resolve(dirname(file), "handbook.html"));
  const sessions = new Map();
  let attempts = [];
  const cookie = (token, seconds) =>
    "garden_admin=" +
    token +
    "; Path=" +
    prefix +
    "; HttpOnly; SameSite=Strict; Max-Age=" +
    seconds +
    (secure ? "; Secure" : "");
  const server = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    function send(code, obj) {
      res.statusCode = code;
      res.end(JSON.stringify(obj));
    }
    try {
      const route = req.method + " " + req.url;
      const now = Date.now();
      for (const [id, expiry] of sessions) if (expiry <= now) sessions.delete(id);
      const sid = req.headers.cookie?.match(/(?:^|;\s*)garden_admin=([\w-]+)/)?.[1];
      if (req.url.startsWith(prefix + "handbook")) {
        return await manual(req, res, () => sessions.get(sid) > Date.now(), body, send, origin);
      }
      if (req.method === "GET" && req.url.split("?")[0] === prefix + "stats") {
        if (!sessions.has(sid)) fail(401, "请重新登录");
        const days = Number(new URL(req.url, origin).searchParams.get("days"));
        return send(200, stats.report([1, 7, 30, 90].includes(days) ? days : 7));
      }
      if (route === "GET " + prefix + "library") {
        return send(200, published(contents()));
      }
      if (route === "GET " + prefix + "manage") {
        if (!sessions.has(sid)) fail(401, "请重新登录");
        return send(200, contents());
      }
      if (route === "GET " + prefix + "session")
        return send(200, { authenticated: sessions.has(sid) });
      if (
        req.headers.origin !== origin ||
        req.headers["content-type"]?.split(";")[0] !== "application/json"
      )
        fail(403, "请求来源不匹配");
      if (route === "POST " + prefix + "trails") {
        if (!sessions.has(sid)) fail(401, "请重新登录");
        return send(200, stats.trails(new URLSearchParams(await body(req, 1024))));
      }
      if (route === "POST " + prefix + "event") {
        if (Number(req.headers["content-length"]) > 512) fail(413, "请求过大");
        const status = stats.event(await body(req, 512), visitorIP(req));
        return send(status, { ok: status === 200 });
      }
      if (route === "POST " + prefix + "login") {
        const input = await body(req);
        attempts = attempts.filter((t) => now - t < 60000);
        if (checking || attempts.length >= 10) fail(429, "请稍后再试");
        attempts.push(now);
        checking = true;
        try {
          if (
            typeof input?.password !== "string" ||
            !input.password ||
            input.password.length > 128 ||
            !timingSafeEqual(
              await digest(input.password, account.salt),
              Buffer.from(account.hash, "hex"),
            ) ||
            input.username !== account.username
          )
            fail(401, "账号或密码不正确");
        } finally {
          checking = false;
        }
        attempts = [];
        sessions.delete(sid);
        if (sessions.size >= 16) sessions.delete(sessions.keys().next().value);
        const key = random();
        sessions.set(key, Date.now() + 8 * 3600000);
        res.setHeader("Set-Cookie", cookie(key, 28800));
        return send(200, { authenticated: true });
      }
      if (route === "POST " + prefix + "logout") {
        sessions.delete(sid);
        res.setHeader("Set-Cookie", cookie("", 0));
        return send(200, { authenticated: false });
      }
      if (!sessions.has(sid)) fail(401, "请重新登录");
      if (route === "PUT " + prefix + "library") {
        const input = await body(req);
        const data = validate(input);
        data.game = input.game === undefined ? contents().game : gameSettings(input.game);
        if (!data.game) fail(400, "请检查游戏参数、轮转周期和白天占比");
        if (!sessions.has(sid) || sessions.get(sid) <= Date.now()) fail(401, "请重新登录");
        if (
          !Number.isSafeInteger(input.version) ||
          !update.run(JSON.stringify(data), input.version).changes
        )
          fail(409, "内容已在其他窗口更新，请重新加载后重试");
        return send(200, { ...data, version: input.version + 1 });
      }
      fail(404, "接口不存在");
    } catch (e) {
      send(e.status || 500, { error: e.status ? e.message : "暂时无法保存，请稍后重试" });
    }
  });
  server.on("close", () => db.close());
  attachWorld(server, origin, db, stats);
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.env.GARDEN_DATA;
  if (!dir) throw Error("未配置 GARDEN_DATA");
  const server = gardenServer({
    file: resolve(dir, "garden.sqlite"),
    account: JSON.parse(
      readFileSync(
        resolve(process.env.CREDENTIALS_DIRECTORY || dir, "admin.sha256"),
        "utf8",
      ).trim(),
    ),
    origin: process.env.GARDEN_ORIGIN || "https://nifun.top",
  });
  server.listen(Number(process.env.GARDEN_PORT || 17836), "127.0.0.1");
}
