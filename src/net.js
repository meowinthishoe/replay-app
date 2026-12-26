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

// asked once more when the connection broke off or the other side stumbled: that's nearly always over a moment later. Not
// when it's the caller who stopped waiting, or for anything but a GET
const STUMBLED = [500, 502, 503, 504];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export const again = (fetch, { wait = pause } = {}) => async (input, init = {}) => {
  if ((init.method || input?.method || "GET").toUpperCase() !== "GET") return fetch(input, init);
  try {
    const res = await fetch(input, init);
    if (!STUMBLED.includes(res.status)) return res;
    res.body?.cancel().catch(() => {});
  } catch (err) {
    if (init.signal?.aborted) throw err;
  }
  await wait(600);
  return fetch(input, init);
};

// replay files: from disk, else Momentum, else the site's own copy (kept for my pbs and the world records)
const SILENT = 12000, TRIES = 3; // ms without a byte before a download is given up · and how often it's started
export function replayFiles({ files, fetch, silent = SILENT, wait = pause }) {
  const busy = new Map();
  const once = (name, load) => {
    if (!busy.has(name)) busy.set(name, load().finally(() => busy.delete(name)));
    return busy.get(name);
  };
  const saved = async (name) => {
    const file = await files.find(name);
    return file && readFile(file);
  };
  // (as long as something keeps coming in it can take its time, on a slow connection)
  const attempt = async (url) => {
    const { hostname } = new URL(url), stop = new AbortController(), got = [];
    let timer;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort(new Error(`${hostname} isn't answering`)), silent);
    };
    try {
      alive();
      const res = await fetch(url, { signal: stop.signal });
      if (!res.ok) {
        res.body?.cancel().catch(() => {});
        throw failed(res.status, `${hostname} answered ${res.status}`);
      }
      for await (const part of res.body || []) {
        alive();
        got.push(part);
      }
    } catch (err) {
      throw stop.signal.aborted ? stop.signal.reason : err;
    } finally {
      clearTimeout(timer);
    }
    const buf = Buffer.concat(got);
    if (!buf.length) throw failed(502, "the replay came back empty");
    return buf;
  };
  const download = async (url) => {
    for (let tries = 1; ; tries++) {
      try {
        return await attempt(url);
      } catch (err) {
        // (it isn't there, or isn't given out: asking again doesn't change that)
        if (tries >= TRIES || (err.status >= 400 && err.status < 500 && err.status !== 429)) throw err;
        await wait(1000 * tries);
      }
    }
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

// the pieces of a map's file (up to 24 MB each, a few at once). The site's code gives each 25 s, however fast the connection
// is: on a slow one a big map never got there, and started over each time. Here it can take as long as something keeps
// coming in, and one that breaks off goes on where it was
const MAP = /^https:\/\/cdn\.momentum-mod\.org\/maps\/[\w-]+\.bsp$/, STALLED = 20000, AGAIN = 4;
export function mapPieces(fetch, { stalled = STALLED, wait = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  return async (url, init) => {
    const [, from, to] = /^bytes=(\d+)-(\d+)$/.exec(init.headers.Range).map(Number), got = [];
    let have = 0, status = 206;
    for (let tries = 0; ; ) {
      const stop = new AbortController(), before = have;
      let timer;
      const alive = () => {
        clearTimeout(timer);
        timer = setTimeout(() => stop.abort(new Error("the map's download stopped")), stalled);
      };
      try {
        alive();
        const res = await fetch(url, { ...init, headers: { ...init.headers, Range: `bytes=${from + have}-${to}` }, signal: stop.signal });
        // (all of the file instead of a piece of it: only of use from its start)
        if (!res.ok || (res.status !== 206 && have)) return res.body?.cancel().catch(() => {}), new Response(null, { status: res.ok ? 502 : res.status });
        status = res.status;
        const left = Number(res.headers.get("content-length")) || 0;
        for await (const part of res.body) {
          alive();
          got.push(part);
          have += part.length;
        }
        if (left && have - before < left) throw new Error("the map's download broke off");
        return new Response(Buffer.concat(got, have), { status });
      } catch (err) {
        // (some of it came in: that's a new start)
        tries = have > before ? 1 : tries + 1;
        if (status !== 206 || tries >= AGAIN) throw err;
        await wait(500 * tries);
      } finally {
        clearTimeout(timer);
      }
    }
  };
}

// puts the fetch above in place of the global one. fetch: the one that goes out
export function install({ fetch, store = null, replays }) {
  const pieces = mapPieces(fetch);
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
    if (MAP.test(url) && /^bytes=\d+-\d+$/.test(init.headers?.Range || "")) return pieces(url, init);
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
