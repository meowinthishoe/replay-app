// What the site's code gets when it calls fetch() here: its database is the one on this computer (src/store.js), a
// replay file is read from disk once it has been downloaded, and everything else goes out as it is.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export const SITE = "https://www.ibemeowing.xyz";
// (never leaves the app: see install)
export const STORE_URL = "http://store.surf.invalid";
const RUN = /^https:\/\/cdn\.momentum-mod\.org\/runs\/([0-9a-f]{40})$/;
export const HASH = /^[0-9a-f]{40}$/;
const failed = (status, message) => Object.assign(new Error(message), { status });
export const sha1 = (buf) => createHash("sha1").update(buf).digest("hex");

// replay files: from disk, else Momentum, else the site's own copy (kept for my pbs and the world records)
export function replayFiles({ files, fetch }) {
  const busy = new Map();
  const once = (name, load) => {
    if (!busy.has(name)) busy.set(name, load().finally(() => busy.delete(name)));
    return busy.get(name);
  };
  const saved = async (name) => {
    const file = await files.find(name);
    return file && readFile(file);
  };
  const download = async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw failed(res.status, `${new URL(url).hostname} answered ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf.length) throw failed(502, "the replay came back empty");
    return buf;
  };
  return {
    momentum: (hash) => once(`replays/${hash}.mtv`, async () => {
      const name = `replays/${hash}.mtv`;
      const there = await saved(name);
      if (there) return there;
      let buf;
      try {
        buf = await download(`https://cdn.momentum-mod.org/runs/${hash}`);
      } catch (err) {
        buf = await download(`${SITE}/surf-runs/copy/${hash}.mtv`).catch(() => {
          throw err;
        });
      }
      await files.save(name, buf).catch((err) => console.error("couldn't keep a replay:", err.message));
      return buf;
    }),
    ksf: (speed, file) => once(`ksf/${file}`, async () => {
      const there = await saved(`ksf/${file}`);
      if (there) return there;
      const buf = await download(`https://ksf.surf/api/replays/${encodeURIComponent(file)}?game=${encodeURIComponent(speed)}`);
      await files.save(`ksf/${file}`, buf).catch((err) => console.error("couldn't keep a replay:", err.message));
      return buf;
    }),
  };
}

// puts the fetch above in place of the global one. fetch: the one that goes out
export function install({ fetch, store = null, replays }) {
  globalThis.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url === `${STORE_URL}/pipeline`) {
      if (!store) return Response.json({ error: "no database here" }, { status: 503 });
      return Response.json(store.run(JSON.parse(init.body)));
    }
    const run = RUN.exec(url);
    if (run && (init.method || "GET").toUpperCase() === "GET") {
      try {
        return new Response(await replays.momentum(run[1]), { headers: { "Content-Type": "application/octet-stream" } });
      } catch (err) {
        if (err.status) return new Response(null, { status: err.status });
        throw err;
      }
    }
    return fetch(input, init);
  };
}

// runs one of the site's functions (function (req, res), like Vercel's) and gives back what it answered
export function call(handler, { method = "GET", url, headers = {}, body }) {
  return new Promise((resolve, reject) => {
    const out = {};
    const res = {
      statusCode: 200,
      setHeader: (k, v) => void (out[k.toLowerCase()] = String(v)),
      getHeader: (k) => out[k.toLowerCase()],
      end(data = "") {
        resolve({ status: res.statusCode, headers: out, body: Buffer.isBuffer(data) ? data : Buffer.from(data) });
        return res;
      },
    };
    Promise.resolve(handler({ method, url, headers, body, socket: {} }, res)).then(() => reject(new Error("no answer")), reject);
  });
}
