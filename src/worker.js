// A background process of the app (src/backend.js starts it), so working things out never makes the window stutter.
// role "stats": /api/surf's answers and replay files. role "maps": converts maps; there can be a few.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { net } from "electron";
import { Files } from "./files.js";
import { API, background, gate } from "./gate.js";
import { HASH, SITE, STORE_URL, call, install, replayFiles, sha1 } from "./net.js";

// (a Momentum ID nobody has: a player without runs, for when nobody said who they are)
const NOBODY = 2 ** 31 - 1;
const { role, dir, me } = JSON.parse(process.argv.at(-1));
const files = new Files(join(dir, "files"));
// Chromium's own network code: the computer's proxy settings and certificates work, as in a browser
const send = (input, init) => net.fetch(input, init), momentum = gate(send);
const out = (input, init) => (API.test(input?.url || input) ? momentum : send)(input, init);
const replays = replayFiles({ files, fetch: out });
const json = (status, data) => ({ status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, body: Buffer.from(JSON.stringify(data)) });

let handle;
if (role === "maps") {
  install({ fetch: out, replays });
  const { mapPart } = await import("./maps.js");
  handle = async ({ url }) => {
    try {
      return { status: 200, headers: { "content-type": "application/octet-stream", "cache-control": "no-store" }, file: await mapPart(new URL(url).searchParams, { files }) };
    } catch (err) {
      return json(err.status || 502, { error: String(err.message || err).slice(0, 200) });
    }
  };
} else {
  mkdirSync(dir, { recursive: true });
  const { Store } = await import("./store.js");
  // (one each: what the site's code keeps about "me" is only ever one player's)
  const store = new Store(join(dir, me.owner ? "surf.db" : `surf-${me.id ?? "nobody"}.db`));
  install({ fetch: out, store, replays });
  // the settings the site's code reads: the database above, whose stats are "mine", and none of the site's limits on
  // processor time (those are for its free server)
  Object.assign(process.env, {
    KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "local", CPU_DAY_MIN: "100000", CPU_MONTH_MIN: "1000000", CPU_BROWSER_MIN: "100000", CPU_BROWSER_MONTH_MIN: "1000000",
    MOMENTUM_USER_ID: String(me.id ?? NOBODY), ...(me.steam && { STEAM_ID: me.steam, KSF_STEAM_ID: me.steam }),
  });
  const { default: surf } = await import("../site/api/surf.js");
  const { parseReplay } = await import("../site/public/surf-mtv.js");
  const { answers } = await import("./answers.js");
  const local = (path, req = {}) => call(surf, { url: path, ...req });
  const site = async (path, init) => {
    const res = await out(SITE + path, { signal: AbortSignal.timeout(60000), ...init });
    return { status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) };
  };
  // someone else's stats, put together like the site's /surf: Momentum's half from its "find your stats", ksf's from here
  const { getKsf, parseSteamID } = await import("../site/lib/surf.js");
  const standIn = async () => {
    const [res, ksf] = await Promise.all([site(`/api/surf?compare=${me.id}&solo=1`), getKsf(process.env).catch((err) => ({ error: String(err?.message || err).slice(0, 200) }))]);
    const { error, momentum } = JSON.parse(res.body.toString());
    if (error || !momentum || momentum.error) throw new Error(error || momentum?.error || "no stats on the site");
    return { status: 200, headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=21600" }, body: Buffer.from(JSON.stringify({ ksf, momentum })) };
  };
  const all = answers({ store, local, quiet: (path) => background.run(true, () => local(path)), site, ...(!me.owner && { standIn }), owner: me.owner, me: me.id });
  const passOn = ({ status, headers, body }) => ({ status, headers: { "content-type": headers["content-type"] || "application/json; charset=utf-8" }, body });

  const jobs = {
    reload: () => all.renewAll(),
    // a replay file from this computer: kept under its hash, like a downloaded one → what it is
    async replay({ bytes }) {
      const buf = Buffer.from(bytes), hash = sha1(buf);
      const run = parseReplay(buf);
      if (!run?.map) throw new Error("that isn't a Momentum Mod replay");
      await files.save(`replays/${hash}.mtv`, buf);
      return { hash, map: run.map.toLowerCase(), player: run.player || "", time: run.time };
    },
    // a Steam ID (or a profile link with one in it) → that player at once, or null: it isn't one
    async steam({ text }) {
      const id = parseSteamID(/steamcommunity\.com\/profiles\/([^/?#]+)/i.exec(text)?.[1] || text);
      if (!id) return null;
      const res = await out(`https://api.momentum-mod.org/v1/users?steamID=${id.steam64}`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error("momentum mod isn't answering right now, try again in a bit");
      const u = (await res.json()).data?.[0];
      return u ? { me: { id: u.id, alias: u.alias, avatar: u.avatarURL || null, steam: id.steam64 } } : { error: "that steam account hasn't played momentum mod" };
    },
    // a replay known only by its hash → the map it's on
    async lookup({ hash }) {
      const run = parseReplay(await replays.momentum(hash));
      return { hash, map: run.map.toLowerCase(), player: run.player || "", time: run.time };
    },
  };
  handle = async ({ job, url, method, headers, body, quiet }) => {
    if (job) return jobs[job](body || {});
    const u = new URL(url), q = u.searchParams;
    const run = /^\/surf-runs\/(?:copy\/)?([0-9a-f]{40})\.mtv$/.exec(u.pathname), rec = /^\/surf-runs\/ksf\/(\w{1,12})\/([\w.-]{1,120}\.rec)$/.exec(u.pathname);
    if (run || rec) {
      try {
        const buf = run ? await replays.momentum(run[1]) : await replays.ksf(rec[1], rec[2]);
        return { status: 200, headers: { "content-type": "application/octet-stream", "cache-control": "no-store" }, body: buf };
      } catch (err) {
        return json(err.status || 502, { error: String(err.message || err).slice(0, 200) });
      }
    }
    // a problem report from the replay viewer goes to the site's owner
    if (method !== "GET" && method !== "HEAD") return passOn(await site(u.pathname + u.search, { method, headers: { "content-type": headers["content-type"] || "application/json" }, body }));
    if (["replay", "file", "proxy"].some((k) => q.has(k))) {
      if (q.has("replay") && !HASH.test(q.get("replay"))) return json(200, { error: "bad replay" });
      const a = await local(u.pathname + u.search, { headers: {} });
      return { ...a, headers: { ...a.headers, "cache-control": "no-store" } };
    }
    return quiet ? background.run(true, () => all.get(q)) : all.get(q);
  };
}

process.parentPort.on("message", async ({ data: { id, ...req } }) => {
  try {
    process.parentPort.postMessage({ id, result: await handle(req) });
  } catch (err) {
    process.parentPort.postMessage({ id, error: String(err?.message || err).slice(0, 300) });
  }
});
process.parentPort.postMessage({ ready: true });
