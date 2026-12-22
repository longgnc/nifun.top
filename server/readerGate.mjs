import { randomBytes } from "node:crypto";
import { visitorIP } from "./analytics.mjs";

// These are coarse crawler signals. They cannot prove that a client is human.
const crawlers =
  /GPTBot|ChatGPT-User|OAI-SearchBot|OpenAI|Claude(?:Bot|-User|-SearchBot|Web)|anthropic|Perplexity|Google-Extended|GoogleOther|Google-CloudVertexBot|Gemini|Bytespider|cohere|CCBot|meta-external|Amazonbot|Applebot|MistralAI|DuckAssistBot|YouBot|AI2Bot|DeepSeek|Diffbot|ImagesiftBot|PetalBot|bot\b|crawler|spider|scrapy|python-requests|curl\/|wget\//i;
export function automated(req) {
  const agent = req.headers["user-agent"];
  const site = req.headers["sec-fetch-site"];
  return (
    !agent ||
    crawlers.test(agent) ||
    (req.method === "POST" && site && site !== "same-origin") ||
    /prefetch|prerender/i.test(req.headers["sec-purpose"] || req.headers.purpose || "")
  );
}

const random = () => randomBytes(24).toString("base64url");
export function readerGate() {
  const pending = new Map(),
    limits = new Map();
  return {
    issue(req, res, token, secure) {
      const now = Date.now();
      for (const [id, v] of pending) if (v.until <= now) pending.delete(id);
      for (const [who, v] of limits) if (v.until <= now) limits.delete(who);
      const who = visitorIP(req) || req.socket.remoteAddress;
      const rate = limits.get(who) || { until: now + 60000, count: 0 };
      if (rate.count >= 60 || pending.size >= 4096) return null;
      rate.count++;
      limits.set(who, rate);
      // Distinct cookies let two new tabs open different links simultaneously.
      const id = random(),
        secret = random();
      const attrs =
        "; Path=/api/garden/handbook/open; HttpOnly; SameSite=Strict" + (secure ? "; Secure" : "");
      res.setHeader("Set-Cookie", "garden_read_" + id + "=" + secret + "; Max-Age=60" + attrs);
      pending.set(id, {
        secret,
        attrs,
        token,
        agent: req.headers["user-agent"],
        until: now + 60000,
      });
      return { id };
    },
    accept(req, res, { token, id }) {
      const item = pending.get(id);
      if (
        !item ||
        item.until <= Date.now() ||
        item.token !== token ||
        item.agent !== req.headers["user-agent"]
      )
        return false;
      const name = "garden_read_" + id + "=";
      if (!req.headers.cookie?.split(/;\s*/).includes(name + item.secret)) return false;
      pending.delete(id);
      res.setHeader("Set-Cookie", name + "; Max-Age=0" + item.attrs);
      return true;
    },
  };
}
