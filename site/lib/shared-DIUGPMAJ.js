// Made by scripts/sync.mjs from the site's code: change it there.
var redis = (env) => env.KV_REST_API_URL && env.KV_REST_API_TOKEN ? { url: env.KV_REST_API_URL, token: env.KV_REST_API_TOKEN } : null;
async function pipeline(db, cmds) {
  if (!cmds.length) return [];
  const res = await fetch(`${db.url}/pipeline`, { method: "POST", headers: { Authorization: `Bearer ${db.token}`, "Content-Type": "application/json" }, body: JSON.stringify(cmds) });
  if (!res.ok) throw new Error(`Redis error ${res.status}`);
  return (await res.json()).map((r) => r && "result" in r ? r.result : null);
}
var isBlobUrl = (src) => /^https:\/\/[\w-]+\.public\.blob\.vercel-storage\.com\//.test(String(src));
var R2_PUBLIC = "http://files.surf.invalid";
var REPLAY_CDN = "https://cdn.momentum-mod.org/runs/";
var FILES = "surf:replays:files";
var RUNS = "surf:replays:runs";
var MAPS = "surf:replays:maps";
var MAX_FILE = 16 * 1024 * 1024;
var cdnHash = (url) => /^https:\/\/cdn\.momentum-mod\.org\/runs\/([0-9a-f]{40})$/i.exec(url || "")?.[1]?.toLowerCase() || null;
var R2_RUNS = "surf-replays/runs/";
var isR2Copy = (url) => typeof url === "string" && url.startsWith(`${R2_PUBLIC}/${R2_RUNS}`);
var isCopy = (url) => isR2Copy(url) || isBlobUrl(url);
var runKey = (r) => `${r.mapID}:${r.trackType}:${r.trackNum}:${r.userID}`;
var sameTime = (a, b) => typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 5e-4;
var parse = (s) => {
  try {
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
};
async function replayLinks(env, runs, remember = () => true) {
  const out = runs.map((r) => {
    const h = cdnHash(r.url);
    return h ? REPLAY_CDN + h : null;
  });
  const db = redis(env);
  if (!db || !runs.length) return out;
  const cmds = [];
  const keep = runs.flatMap((r, i) => out[i] && remember(r, i) ? [runKey(r), JSON.stringify({ h: cdnHash(r.url), t: r.time })] : []);
  if (keep.length) cmds.push(["HSET", RUNS, ...keep]);
  const missing = runs.map((r, i) => out[i] ? -1 : i).filter((i) => i >= 0);
  if (missing.length) cmds.push(["HMGET", RUNS, ...missing.map((i) => runKey(runs[i]))]);
  const res = await pipeline(db, cmds).catch(() => null);
  if (!missing.length || !res) return out;
  const found = res[res.length - 1] || [];
  const hashes = missing.map((i, j) => {
    const e = parse(found[j]);
    return e && /^[0-9a-f]{40}$/.test(e.h || "") && sameTime(e.t, runs[i].time) ? e.h : null;
  });
  const want = [...new Set(hashes.filter(Boolean))];
  if (!want.length) return out;
  const urls = (await pipeline(db, [["HMGET", FILES, ...want]]).catch(() => null))?.[0] || [];
  const saved = new Map(want.map((h, k) => [h, isCopy(urls[k]) ? urls[k] : null]));
  missing.forEach((i, j) => {
    if (hashes[j]) out[i] = saved.get(hashes[j]) || null;
  });
  return out;
}
async function runFile(env, run) {
  const db = redis(env);
  if (!db) return null;
  const e = parse((await pipeline(db, [["HGET", RUNS, runKey(run)]]).catch(() => null))?.[0]);
  return e && /^[0-9a-f]{40}$/.test(e.h || "") && sameTime(e.t, run.time) ? e.h : null;
}
async function copyLink(env, hash) {
  const db = redis(env);
  if (!db || !/^[0-9a-f]{40}$/.test(hash || "")) return null;
  const url = (await pipeline(db, [["HGET", FILES, hash]]).catch(() => null))?.[0];
  return isCopy(url) ? url : null;
}
async function fetchReplay(env, hash, init = {}) {
  const db = redis(env);
  const saved = db ? (await pipeline(db, [["HGET", FILES, hash]]).catch(() => null))?.[0] : null;
  if (isR2Copy(saved)) {
    const res = await fetch(saved, init).catch(() => null);
    if (res?.ok) return res;
  }
  let cdn = null, failed = null;
  try {
    cdn = await fetch(REPLAY_CDN + hash, init);
    if (cdn.ok) return cdn;
  } catch (e) {
    failed = e;
  }
  if (isBlobUrl(saved)) {
    const res = await fetch(saved, init).catch(() => null);
    if (res?.ok) return res;
  }
  if (cdn) return cdn;
  throw failed;
}
export { redis, pipeline, REPLAY_CDN, MAPS, replayLinks, runFile, copyLink, fetchReplay };
