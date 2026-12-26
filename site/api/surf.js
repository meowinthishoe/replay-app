// Made by scripts/sync.mjs from the site's code: change it there.
import { getBoard, getCloseCalls, getCompare, getCompareReplay, getCompletion, getGoals, getGroupTimes, getKsfBoard, getKsfMapBrowser, getKsfMaps, getKsfParses, getKsfPlayer, getKsfRecords, getKsfReplay, getKsfZones, getMapBrowser, getMapPage, getMomentumClimb, getMomentumRuns, getRecent, getRecommend, getReplay, getRunReplay, getSharedReplay, getSurf, getSurfMaps, siteEnv } from "../lib/shared-CHDBPDJG.js";
import "../lib/shared-GYZLMAFG.js";
import { getReplayMovement } from "../lib/shared-IAUIFLAQ.js";
import { REPLAY_CDN, fetchReplay } from "../lib/shared-2NKGPTB2.js";
import "../lib/shared-BNFTJNDT.js";
import "../lib/shared-INT2BORQ.js";
import "../lib/shared-AXJOZSLK.js";
import "../lib/shared-LGHIKQ4L.js";
import { gzipSync } from "node:zlib";
var ALLOWED_HOSTS = /* @__PURE__ */ new Set(["cdn.momentum-mod.org", "api.momentum-mod.org", "www.ibemeowing.xyz", "ibemeowing.xyz"]);
function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}
async function replayProxy(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { error: "Use GET" });
  const target = new URL(req.url, "http://x").searchParams.get("url");
  if (!target) return sendJson(res, 400, { error: "Missing ?url= query parameter" });
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return sendJson(res, 400, { error: "Invalid URL" });
  }
  if (parsed.protocol !== "https:" || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return sendJson(res, 403, { error: `Host "${parsed.hostname}" is not in ALLOWED_HOSTS` });
  }
  try {
    const waitOf = (res2) => Math.max(0, ...["retry-after", "retry-after-short", "retry-after-long"].map((h) => Number(res2.headers.get(h)) || 0));
    let upstream;
    for (let tries = 3; ; tries--) {
      upstream = await fetch(parsed.toString(), { headers: { "User-Agent": "SurfReplayAnalyzer/1.0" }, signal: AbortSignal.timeout(2e4) });
      if (upstream.status !== 429 || tries <= 1) break;
      const wait = Math.min(4, waitOf(upstream) || 1.5);
      await upstream.arrayBuffer().catch(() => {
      });
      await new Promise((r) => setTimeout(r, wait * 1e3));
    }
    const body = Buffer.from(await upstream.arrayBuffer());
    res.statusCode = upstream.status;
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/octet-stream");
    if (upstream.ok) res.setHeader("Cache-Control", "public, max-age=300");
    else {
      res.setHeader("Cache-Control", "no-store");
      const retryAfter = waitOf(upstream);
      if (retryAfter) res.setHeader("Retry-After", String(retryAfter));
    }
    res.end(body);
  } catch (err) {
    return sendJson(res, 502, { error: "Upstream fetch failed", detail: String(err) });
  }
}
var LIMIT = Math.floor(4.2 * 1024 * 1024);
var compress = (body) => gzipSync(body, { level: 6 });
async function handler(req, res) {
  const env = await siteEnv(process.env);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  const q = new URL(req.url, "http://x").searchParams;
  if (q.get("proxy") === "1") return replayProxy(req, res);
  if (q.has("ksf-replay")) {
    try {
      const data2 = await getKsfReplay(q.get("ksf-replay"), q.get("file"));
      res.setHeader("Cache-Control", "public, s-maxage=1800, stale-while-revalidate=86400");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("share") && q.has("cmp")) {
    try {
      const data2 = await getCompareReplay(env, q.get("share"), q.get("track") || "main", q.get("cmp"));
      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("share")) {
    try {
      const data2 = await getSharedReplay(env, q.get("share"), q.get("track") || "pb", q.get("user"));
      res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.get("boards") === "1") {
    try {
      const data2 = await getSurfMaps(env);
      res.setHeader("Cache-Control", "public, s-maxage=21600, stale-while-revalidate=86400");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("board")) {
    try {
      const data2 = await getBoard(env, { map: q.get("board"), track: q.get("track") || "main", page: q.get("page") || 1, find: q.get("find") || "" });
      res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=600");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("mappage")) {
    try {
      const data2 = await getMapPage(env, q.get("mappage"), { player: q.get("player") || null });
      res.setHeader("Cache-Control", data2.incomplete ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      const missing = err?.status === 404 && !/player/i.test(err?.message || "");
      res.setHeader("Cache-Control", missing ? "public, s-maxage=300" : "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200), ...missing ? { notFound: true } : {} }));
    }
  }
  if (q.has("groups")) {
    try {
      const data2 = await getGroupTimes(env, q.get("groups"));
      res.setHeader("Cache-Control", data2.incomplete ? "no-store" : "public, s-maxage=600, stale-while-revalidate=1800");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      const missing = err?.status === 404;
      res.setHeader("Cache-Control", missing ? "public, s-maxage=300" : "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200), ...missing ? { notFound: true } : {} }));
    }
  }
  if (q.get("maps") === "1") {
    try {
      const data2 = await getMapBrowser(env);
      res.setHeader("Cache-Control", data2.mineError ? "public, s-maxage=60" : "public, s-maxage=600, stale-while-revalidate=1800");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("run")) {
    try {
      const data2 = await getRunReplay(env, q.get("run"), q.get("map"));
      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.statusCode = err?.status || 400;
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("completion")) {
    let data2;
    try {
      data2 = await getCompletion(env, q.get("completion"));
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error ? "public, s-maxage=30" : "public, s-maxage=300, stale-while-revalidate=900");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("recommend") && (q.get("mm") === "1" || q.get("mm") === "2")) {
    let data2;
    try {
      data2 = await getMomentumClimb(env, q.get("recommend"), q.get("mm") === "2" ? "mm2" : "mm");
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error ? "public, s-maxage=30" : data2.pending > 0 ? "public, s-maxage=15" : "public, s-maxage=600, stale-while-revalidate=900");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("recommend")) {
    const step2 = q.get("step") === "1";
    let data2;
    try {
      data2 = await getRecommend(env, q.get("recommend"), { step: step2 });
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error ? "public, s-maxage=30" : step2 ? "public, s-maxage=10" : data2.pending > 0 ? "public, s-maxage=15" : "public, s-maxage=300, stale-while-revalidate=600");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("recent")) {
    let data2;
    try {
      data2 = await getRecent(env, q.get("recent"), { vs: q.get("vs") });
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    const failed2 = data2.error || data2.players?.length && data2.players.every((p) => !p.pbs);
    res.setHeader("Cache-Control", failed2 ? "public, s-maxage=30" : "public, s-maxage=300, stale-while-revalidate=600");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("ksf")) {
    let data2;
    try {
      data2 = await getKsfPlayer(env, q.get("ksf"), { vs: q.get("vs") === "1" });
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error ? "public, s-maxage=30" : "public, s-maxage=600, stale-while-revalidate=1800");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("ksf-board") || q.has("ksf-parses") || q.has("ksf-maps") || q.has("ksf-records") || q.has("ksf-zones")) {
    let data2;
    try {
      data2 = q.has("ksf-zones") ? await getKsfZones(env, q.get("ksf-zones").trim()) : q.has("ksf-records") ? await getKsfRecords(env, q.get("ksf-records").trim()) : q.has("ksf-board") ? await getKsfBoard(env, q.get("ksf-board")) : q.has("ksf-parses") ? await getKsfParses(env, q.get("ksf-parses").trim()) : q.get("ksf-maps") === "all" ? await getKsfMapBrowser(env) : await getKsfMaps(env);
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error ? "public, s-maxage=30" : q.get("ksf-maps") === "all" ? data2.mineError ? "public, s-maxage=60" : "public, s-maxage=600, stale-while-revalidate=1800" : q.has("ksf-maps") ? "public, s-maxage=86400, stale-while-revalidate=604800" : "public, s-maxage=1800, stale-while-revalidate=86400");
    return res.end(JSON.stringify(data2));
  }
  if (q.get("closecalls") === "1") {
    let data2;
    try {
      data2 = await getCloseCalls(env, { user: q.get("user") || null });
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error ? "public, s-maxage=30" : q.get("user") ? "public, s-maxage=300, stale-while-revalidate=600" : "public, s-maxage=1800, stale-while-revalidate=3600");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("goals")) {
    let data2;
    try {
      data2 = await getGoals(env, q.get("goals"), { user: q.get("user") });
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    const failed2 = data2.error || Object.values(data2.goals || {}).some((g) => g.error);
    res.setHeader("Cache-Control", failed2 ? "public, s-maxage=30" : "public, s-maxage=600, stale-while-revalidate=1800");
    return res.end(JSON.stringify(data2));
  }
  if (q.has("compare")) {
    const step2 = q.get("step") === "1";
    let data2;
    try {
      data2 = await getCompare(env, q.get("compare"), { step: step2, all: q.get("all") === "1", solo: q.get("solo") === "1", other: q.get("with") || "", kind: q.get("kind") || "main" });
    } catch (err) {
      data2 = { error: String(err?.message || err).slice(0, 200) };
    }
    res.setHeader("Cache-Control", data2.error || data2.momentum?.error ? "public, s-maxage=30" : step2 ? "public, s-maxage=10" : data2.momentum?.pending > 0 || data2.late ? "public, s-maxage=15" : "public, s-maxage=300, stale-while-revalidate=600");
    return res.end(JSON.stringify(data2));
  }
  const gzip = /\bgzip\b/.test(req.headers?.["accept-encoding"] || "");
  const sendBig = (body, type, shrink = null) => {
    let out = gzip ? compress(body) : body;
    while (shrink && out.length > LIMIT && body.length > 1024) {
      const smaller = shrink(body);
      if (smaller.length >= body.length) break;
      body = smaller;
      out = gzip ? compress(body) : body;
    }
    if (q.has("map") && out.length > LIMIT) throw new Error("This map part exceeds the response limit.");
    res.setHeader("Content-Type", type);
    res.setHeader("Vary", "Accept-Encoding");
    if (gzip) res.setHeader("Content-Encoding", "gzip");
    return res.end(out);
  };
  if (q.has("replay") && q.get("move") === "1") {
    try {
      const data2 = await getReplayMovement(env, q.get("replay"));
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=2592000, immutable");
      return sendBig(Buffer.from(JSON.stringify(data2)), "application/json; charset=utf-8");
    } catch (err) {
      const hiccup = ["TimeoutError", "AbortError"].includes(err?.name) || err instanceof TypeError && err.message === "fetch failed" || /^Momentum answered 5/.test(err?.message || "");
      if (hiccup) res.statusCode = 502;
      res.setHeader("Cache-Control", hiccup ? "no-store" : "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("file")) {
    const hash = String(q.get("file") || "").toLowerCase();
    if (!/^[0-9a-f]{40}$/.test(hash)) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: "bad replay" }));
    }
    try {
      const r = await fetchReplay(env, hash, { signal: AbortSignal.timeout(2e4) });
      if (!r.ok) throw new Error(`Momentum answered ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 4 * 1024 * 1024) {
        res.statusCode = 302;
        res.setHeader("Location", REPLAY_CDN + hash);
        return res.end();
      }
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("Content-Disposition", `attachment; filename="${hash}.mtv"`);
      res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=31536000, immutable");
      return res.end(buf);
    } catch (err) {
      res.statusCode = 502;
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("replay")) {
    try {
      const data2 = await getReplay(env, q.get("replay"));
      res.setHeader("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  if (q.has("runs")) {
    try {
      const data2 = await getMomentumRuns(env, q.get("runs"), { userID: q.get("user") });
      res.setHeader("Cache-Control", data2.incomplete ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600");
      return res.end(JSON.stringify(data2));
    } catch (err) {
      res.setHeader("Cache-Control", "public, s-maxage=30");
      return res.end(JSON.stringify({ error: String(err?.message || err).slice(0, 200) }));
    }
  }
  const all = q.get("all") === "1";
  const step = q.get("step") === "1";
  const data = await getSurf(env, { all, step, both: q.get("both") === "1" });
  const failed = (data.ksf?.error ?? true) && data.momentum?.error;
  res.setHeader("Cache-Control", failed ? "public, s-maxage=30" : step ? "public, s-maxage=10" : all ? "public, s-maxage=1800, stale-while-revalidate=3600" : data.momentum?.pending > 0 ? "public, s-maxage=15" : "public, s-maxage=300, stale-while-revalidate=21600");
  res.end(JSON.stringify(data));
}
var surf_default = handler;
export { surf_default as default };
