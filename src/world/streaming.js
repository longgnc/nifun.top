// Each task reports a weighted share of actual downloads, then shader setup.
// Some CDNs strip Content-Length. Complete those jobs at decode, not on a timer.
export function meter(report = () => {}) {
  const parts = new Map();
  let high = 0;
  function set(value) {
    if (value > high) {
      high = value;
      report(high);
    }
  }
  return {
    set,
    part(key, weight) {
      parts.set(key, 0);
      return (n) => {
        parts.set(key, Math.min(1, n) * weight);
        set([...parts.values()].reduce((a, b) => a + b, 0));
      };
    },
  };
}
export function avatarCache(loader) {
  const requests = new Map(),
    consumed = new Set();
  let idle = 0,
    busy = false,
    closed = false,
    frames = 0;
  const network = navigator.connection;
  const url = (id) =>
    "/assets/avatars/" +
    (id === "keqing" ? "thunder" : id) +
    ".glb?v=" +
    (id === "cord" ? "actions2" : id === "tang" ? "silk2" : "autumn1");
  async function read(id, job, priority) {
    const res = await fetch(url(id), { priority, signal: job.abort.signal });
    if (!res.ok) throw new Error("Model " + id + " unavailable");
    const total = Number(res.headers.get("Content-Length"));
    if (!res.body) return res.arrayBuffer();
    const reader = res.body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
      if (total) job.progress = Math.min(0.93, (0.93 * size) / total);
      job.notify?.(job.progress);
    }
    job.progress = 0.94;
    job.notify?.(0.94);
    return new Blob(chunks).arrayBuffer();
  }
  function bytes(id, priority) {
    if (!requests.has(id)) {
      const job = { progress: 0, abort: new AbortController() };
      requests.set(id, job);
      job.promise = read(id, job, priority).catch((error) => {
        requests.delete(id);
        throw error;
      });
    }
    return requests.get(id);
  }
  async function get(id, notify = () => {}) {
    const job = bytes(id, "high");
    job.notify = notify;
    notify(job.progress);
    try {
      const payload = await job.promise;
      if (closed) throw new Error("World disposed");
      const data = await loader.parseAsync(payload, "/assets/avatars/");
      consumed.add(id);
      notify(1);
      return data;
    } finally {
      requests.delete(id);
    }
  }
  // Speculation only retains compressed GLBs. Skinning, image decoding and GPU
  // allocation stay out of the flight loop. Limit to one low priority request.
  const queue = ["cord", "lance", "tang", "mystic", "yu", "keqing", "riko", "cloud"];
  function warm(elapsed, allowed) {
    if (!queue.length || closed || busy) return;
    if (
      !allowed ||
      elapsed > 0.031 ||
      document.hidden ||
      network?.saveData ||
      /2g|3g/.test(network?.effectiveType) ||
      navigator.deviceMemory <= 2
    ) {
      frames = 0;
      return;
    }
    if (++frames < 70 || idle) return;
    const run = () => {
      idle = 0;
      if (closed || frames < 70 || document.hidden) return;
      frames = 0;
      let k;
      do {
        k = queue.shift();
      } while (k && (consumed.has(k) || requests.has(k)));
      if (!k) return;
      busy = true;
      bytes(k, "low")
        .promise.catch(() => {})
        .finally(() => {
          busy = false;
        });
    };
    idle = window.requestIdleCallback ? window.requestIdleCallback(run) : setTimeout(run, 60);
  }
  function dispose() {
    closed = true;
    if (idle) (window.cancelIdleCallback || window.clearTimeout)(idle);
    for (const job of requests.values()) job.abort.abort();
    requests.clear();
  }
  return { get, warm, dispose };
}
