import { automated, readerGate } from "./readerGate.mjs";
import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

// Apply the same print policy to the outer page and the guest document.
// The authenticated original retains its own print button and styles.
const guestPolicy = `
<style>
#guest-print-notice{position:fixed;bottom:10vh;left:50%;transform:translateX(-50%);background:#372e27;color:white;z-index:2147483647;font:15px/1.6 system-ui;padding:12px 18px;border-radius:10px;width:max-content;max-width:90vw}
@media print {
  html:root body,html:root dialog,html:root dialog::backdrop{display:none!important}
  html:root{color-scheme:light!important;background:white!important}
  html:root::after{content:"该分享仅限在线阅读，不支持打印或另存为 PDF。";display:block;color:black;font:16px/2 sans-serif}
}
</style>
<script>
(()=>{
 let timer;
 window.addEventListener("keydown",e=>{
  if(!(e.ctrlKey||e.metaKey)||!(e.code==="KeyP"||e.key.toLowerCase()==="p"))return;
  e.preventDefault();
  e.stopImmediatePropagation();
  let notice=document.getElementById("guest-print-notice");
  if(!notice){
    notice=document.createElement("div");
    notice.id="guest-print-notice";
    notice.setAttribute("role","alert");
    notice.textContent="该分享仅限在线阅读，不支持打印或另存为 PDF。";
  }
  (document.querySelector("dialog[open]")||document.body).append(notice);
  clearTimeout(timer);
  timer=setTimeout(()=>notice.remove(),3000);
 },true);
})();
</script>`;
const portal = Buffer.from(
  readFileSync(new URL("./reader.html", import.meta.url), "utf8").replace(
    "</head>",
    guestPolicy + "</head>",
  ),
);
const unavailable = { error: "此链接已失效，请联系分享者。" };

export function handbook(db, path) {
  const gate = readerGate();
  db.exec(`CREATE TABLE IF NOT EXISTS handbook_shares (
    token TEXT PRIMARY KEY, created INTEGER NOT NULL, expires INTEGER NOT NULL,
    quota INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, revoked INTEGER
  )`);
  const list = db.prepare(`SELECT * FROM handbook_shares ORDER BY created DESC, rowid DESC`);
  const create = db.prepare(
    "INSERT INTO handbook_shares(token,created,expires,quota) VALUES(?,?,?,?) RETURNING *",
  );
  const revoke = db.prepare(
    "UPDATE handbook_shares SET revoked=? WHERE token=? AND revoked IS NULL",
  );
  const valid = " WHERE token=? AND revoked IS NULL AND expires>? AND used<quota";
  const check = db.prepare("SELECT 1 FROM handbook_shares" + valid);
  const consume = db.prepare(
    "UPDATE handbook_shares SET used=used+1" + valid + " RETURNING expires",
  );
  const purge = db.prepare("DELETE FROM handbook_shares WHERE expires<? OR revoked<?");
  let html, guestHtml;
  function guestDocument() {
    if (!guestHtml) {
      const source = document().toString("utf8");
      if (!source.includes("</head>")) throw Error("Invalid handbook");
      guestHtml = Buffer.from(
        source
          .replace('<button id="print">打印</button>', "")
          .replace("$('#print').onclick=()=>window.print()", "")
          .replace("</head>", guestPolicy + "</head>"),
      );
    }
    return guestHtml;
  }
  function document() {
    if (!html) {
      html = readFileSync(path);
      if (!html.length) throw Error("Empty handbook");
    }
    return html;
  }
  return async function handle(req, res, isAdmin, body, send, origin) {
    const route = req.method + " " + req.url.slice("/api/garden/handbook".length);
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.setHeader("X-Frame-Options", route === "GET " ? "SAMEORIGIN" : "DENY");
    function page(bytes) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Length", bytes.length);
      res.end(bytes);
    }
    const guest = route === "POST /open" || route === "POST /status";
    if ((guest || route === "GET /read") && automated(req))
      return send(403, { error: "此链接仅支持浏览器在线阅读。" });
    if (route === "GET /read") return page(portal);
    if (!guest && !isAdmin()) return send(401, { error: "请重新登录" });
    if (route === "GET /shares") {
      const now = Date.now();
      const cutoff = now - 30 * 86400000;
      purge.run(cutoff, cutoff);
      return send(200, { now, shares: list.all() });
    }
    if (route === "GET ") return page(document());
    if (
      req.headers.origin !== origin ||
      req.headers["content-type"]?.split(";")[0] !== "application/json"
    )
      return send(403, { error: "请求来源不匹配" });
    const data = await body(req, 1024);
    const token = typeof data?.token === "string" ? data.token : "";
    if (guest) {
      // Previewing the link never spends a read. Recheck atomically when issuing the HTML.
      const info = check.get(token, Date.now());
      if (!info) return send(410, unavailable);
      if (route === "POST /status") {
        const challenge = gate.issue(req, res, token, origin.startsWith("https:"));
        if (!challenge) return send(429, { error: "请求过于频繁，请稍后再试。" });
        return send(200, challenge);
      }
      if (!gate.accept(req, res, data)) return send(403, { error: "请重新打开链接。" });
      const bytes = guestDocument();
      const grant = consume.get(token, Date.now());
      if (!grant) return send(410, unavailable);
      res.setHeader("X-Valid-For", String(Math.max(0, grant.expires - Date.now())));
      return page(bytes);
    }
    if (!isAdmin()) return send(401, { error: "请重新登录" });
    if (route === "POST /revoke") {
      revoke.run(Date.now(), token);
      return send(200, { ok: true });
    }
    if (route === "POST /shares") {
      const { minutes, quota } = data || {};
      if (
        !Number.isInteger(minutes) ||
        minutes < 1 ||
        minutes > 525600 ||
        !Number.isInteger(quota) ||
        quota < 1 ||
        quota > 10000
      )
        return send(400, { error: "有效期为 1 分钟至 365 天，查阅次数为 1 至 10000 次。" });
      guestDocument();
      const now = Date.now();
      return send(
        201,
        create.get(randomBytes(32).toString("base64url"), now, now + minutes * 60000, quota),
      );
    }
    send(404, { error: "接口不存在" });
  };
}
