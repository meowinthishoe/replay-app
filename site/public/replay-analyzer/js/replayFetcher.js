import { parseReplay } from "./mtvParser.js";
import { loadNames } from "./mapSuggest.js";
import { otherName, toMomentum, typedName } from "../../port/map-names.js";
const SHA1_REGEX = /^[a-f0-9]{40}$/i;
const CDN_RUN_REGEX = /cdn\.momentum-mod\.org\/runs\/([a-f0-9]{40})/i;
const API_SURF_REGEX = /\/api\/surf\?file=([a-f0-9]{40})/i;
const MOMENTUM_API_BASE = "https://api.momentum-mod.org/v1";
const MOMENTUM_CDN_BASE = "https://cdn.momentum-mod.org/runs/";
const MAP_SLUG_REGEX = /^[a-z0-9_.-]{1,64}$/i;
const SITE_REPLAY_PATH_REGEX = /^\/replay\/([^/?#]+?)(?:(_wr)|\/(pb|wr|[sb][1-9]\d?(?:[_/]wr)?))?\/?$/i;
const SITE_REPLAY_HOSTS = /* @__PURE__ */ new Set(["ibemeowing.xyz", "www.ibemeowing.xyz"]);
export const FETCHER_CONFIG = { proxyEndpoint: "/api/replay-proxy" };
function currentOrigin(fallback = "https://www.ibemeowing.xyz") {
  if (typeof window !== "undefined" && window.location?.origin && window.location.origin !== "null") {
    return window.location.origin;
  }
  return fallback;
}
async function throwHttpError(res, url, prefix = "") {
  let detail = "";
  try {
    const ct = (res.headers?.get?.("content-type") || "").toLowerCase();
    if (ct.includes("json")) {
      const body = await res.clone().json();
      if (body?.error) detail = `: ${body.error}`;
    }
  } catch {
  }
  throw new Error(`${prefix}HTTP ${res.status} fetching ${url}${detail}`);
}
const PROXY_AT_ONCE = 3;
let proxyActive = 0;
const proxyQueue = [];
async function proxyFetch(url, options, tries = 2) {
  if (proxyActive >= PROXY_AT_ONCE) await new Promise((resolve) => proxyQueue.push(resolve));
  proxyActive++;
  let res;
  try {
    res = await fetch(url, options);
  } finally {
    proxyActive--;
    proxyQueue.shift()?.();
  }
  if (res.status === 429 && tries > 1) {
    const wait = Math.min(8, Number(res.headers.get("retry-after")) || 3);
    await new Promise((resolve) => setTimeout(resolve, wait * 1e3));
    return proxyFetch(url, options, tries - 1);
  }
  return res;
}
async function smartFetch(url, options = {}) {
  const isSameOrigin = url.startsWith("/") || typeof window !== "undefined" && url.startsWith(window.location.origin);
  if (isSameOrigin || !FETCHER_CONFIG.proxyEndpoint) {
    const res = await fetch(url, options);
    if (!res.ok) await throwHttpError(res, url);
    return res;
  }
  const proxyOnly = /^https:\/\/(api|cdn)\.momentum-mod\.org\//i.test(url);
  const runFile = /^https:\/\/cdn\.momentum-mod\.org\/runs\/([a-f0-9]{40})$/i.exec(url);
  if (runFile) {
    try {
      const res = await fetch(`/surf-runs/${runFile[1].toLowerCase()}.mtv`, options);
      if (res.ok) return res;
    } catch {
    }
  }
  if (!proxyOnly) {
    try {
      const res = await fetch(url, { ...options, mode: "cors" });
      if (res.ok) return res;
    } catch {
    }
  }
  const proxiedUrl = `${FETCHER_CONFIG.proxyEndpoint}?url=${encodeURIComponent(url)}`;
  const proxiedRes = await proxyFetch(proxiedUrl, options);
  if (proxiedRes.status === 429) {
    throw new Error("Momentum Mod is getting too many requests right now (HTTP 429). Wait a minute and press analyze again, or download the .mtv file and drop it in.");
  }
  if (!proxiedRes.ok) {
    let detail = "";
    try {
      const ct = (proxiedRes.headers?.get?.("content-type") || "").toLowerCase();
      if (ct.includes("json")) {
        const body = await proxiedRes.clone().json();
        if (body?.error) detail = ` (${body.error})`;
      }
    } catch {
    }
    throw new Error(`Could not fetch ${url} directly or via ${FETCHER_CONFIG.proxyEndpoint} (HTTP ${proxiedRes.status})${detail}. Make sure /api/replay-proxy is deployed or download the .mtv file and drop it in.`);
  }
  return proxiedRes;
}
export function buildSiteViewerUrl({ mapName, trackType = 0, trackNum = 1, isWr = false, userId = null, replayHash = null, preferRunHash = false, gamemode = 1, origin = null } = {}) {
  const map = String(mapName || "").trim().toLowerCase();
  if (!map || map === "unknown_map" || !MAP_SLUG_REGEX.test(map)) return null;
  const base = String(origin || currentOrigin()).replace(/\/+$/, "");
  const tType = Number(trackType) || 0;
  const rawNum = Number(trackNum);
  const tNum = Number.isInteger(rawNum) && rawNum >= 1 && rawNum <= 99 ? rawNum : 1;
  const trackSeg = tType === 1 ? `s${tNum}` : tType === 2 ? `b${tNum}` : "";
  const cleanHash = SHA1_REGEX.test(String(replayHash || "").trim()) ? String(replayHash).trim().toLowerCase() : null;
  const cleanUser = /^\d{1,12}$/.test(String(userId ?? "").trim()) ? String(userId).trim() : null;
  const isSurf = Number(gamemode || 1) === 1;
  if (preferRunHash && cleanHash) {
    return `${base}/replay/${map}${trackSeg ? `/${trackSeg}` : ""}?run=${cleanHash}`;
  }
  if (isWr && isSurf) {
    if (trackSeg) return `${base}/replay/${map}/${trackSeg}/wr`;
    return `${base}/replay/${map}_wr`;
  }
  if (cleanUser && isSurf) {
    return `${base}/replay/${map}${trackSeg ? `/${trackSeg}` : ""}?user=${cleanUser}`;
  }
  if (cleanHash) {
    return `${base}/replay/${map}${trackSeg ? `/${trackSeg}` : ""}?run=${cleanHash}`;
  }
  return null;
}
export function buildClosestSiteUrl(mapName, { trackType = 0, trackNum = 1, isWr = false, origin = null } = {}) {
  const map = String(mapName || "").trim().toLowerCase();
  if (!map || map === "unknown_map" || !MAP_SLUG_REGEX.test(map)) return null;
  const base = String(origin || currentOrigin()).replace(/\/+$/, "");
  const tType = Number(trackType) || 0;
  const rawNum = Number(trackNum);
  const tNum = Number.isInteger(rawNum) && rawNum >= 1 && rawNum <= 99 ? rawNum : 1;
  const trackSeg = tType === 1 ? `s${tNum}` : tType === 2 ? `b${tNum}` : "";
  if (isWr) {
    return trackSeg ? `${base}/replay/${map}/${trackSeg}/wr` : `${base}/replay/${map}_wr`;
  }
  return `${base}/replay/${map}${trackSeg ? `/${trackSeg}` : ""}`;
}
let myMapsPromise = null;
function loadMyMaps() {
  myMapsPromise ||= fetch("/api/surf?all=1").then((r) => r.ok ? r.json() : {}).then((d) => Array.isArray(d?.momentum?.maps) ? d.momentum.maps.map((m) => String(m.map || "")).filter(Boolean) : []).catch(() => {
    myMapsPromise = null;
    return [];
  });
  return myMapsPromise;
}
const MAP_WORD = /^([a-z0-9][a-z0-9_.-]*?)(_wr)?(?:\s*[\s/]\s*(pb|wr|[sb]\d{1,2}(?:\s*[\s/]\s*wr)?))?$/i;
const MODE_PREFIX = /^(surf|bhop|kz|climb|rj|sj|ahop|conc|df|tricksurf)_/i;
export async function resolveMapNameInput(rawInput) {
  const typedIn = (rawInput || "").trim();
  const input = /\/maps\//i.test(typedIn) ? typedName(typedIn) : typedIn;
  if (!input || SHA1_REGEX.test(input) || input.includes("://") || /^www\./i.test(input)) return null;
  const m = input.match(MAP_WORD);
  if (!m || /\.(mtv|json)$/i.test(m[1])) return null;
  const typed = m[1].toLowerCase();
  const key = typed.replace(/^surf_/, "");
  const maps = await loadMyMaps();
  const short = (n) => n.toLowerCase().replace(/^surf_/, "");
  const byName = (a, b) => a.length - b.length || a.localeCompare(b);
  const exact = (n) => n.toLowerCase() === typed || short(n) === key;
  const renamed = (n) => otherName(short(n)) === key;
  const all = await loadNames();
  const map = maps.find(exact) || all.find(exact) || maps.find(renamed) || all.find(renamed) || maps.filter((n) => short(n).startsWith(key)).sort(byName)[0] || maps.filter((n) => short(n).includes(key)).sort(byName)[0] || toMomentum(MODE_PREFIX.test(typed) ? typed : `surf_${key}`);
  const extra = (m[3] || "").toLowerCase().replace(/\s+/g, "/");
  if (m[2] || extra === "wr") return `/replay/${map}_wr`;
  if (!extra || extra === "pb") return `/replay/${map}`;
  return `/replay/${map}/${extra}`;
}
export async function loadReplayFromUrl(rawInput) {
  const input = (rawInput || "").trim();
  if (!input) throw new Error("Please paste a replay link or hash.");
  if (SHA1_REGEX.test(input)) {
    const hash2 = input.toLowerCase();
    const cdnUrl2 = `${MOMENTUM_CDN_BASE}${hash2}`;
    return attachHashViewerMeta(await fetchAndParseMtv(cdnUrl2, hash2.slice(0, 8)), hash2, cdnUrl2);
  }
  const cdnMatch = input.match(CDN_RUN_REGEX);
  if (cdnMatch) {
    const hash2 = cdnMatch[1].toLowerCase();
    const cdnUrl2 = `${MOMENTUM_CDN_BASE}${hash2}`;
    return attachHashViewerMeta(await fetchAndParseMtv(cdnUrl2, hash2.slice(0, 8)), hash2, cdnUrl2);
  }
  const apiSurfMatch = input.match(API_SURF_REGEX);
  if (apiSurfMatch) {
    const hash2 = apiSurfMatch[1].toLowerCase();
    const cdnUrl2 = `${MOMENTUM_CDN_BASE}${hash2}`;
    const res = await smartFetch(input);
    const buf = await res.arrayBuffer();
    const parsed2 = parseReplay(buf, hash2.slice(0, 8));
    parsed2.sourceUrl = input;
    return attachHashViewerMeta(parsed2, hash2, cdnUrl2);
  }
  const siteUrl = parseSiteReplayUrl(input);
  if (siteUrl) return loadSiteReplay(siteUrl);
  if (/\.(mtv|json)(\?.*)?$/i.test(input)) {
    const parsed2 = await fetchAndParseMtv(input, input.split("/").pop());
    parsed2.closestPageUrl = buildClosestSiteUrl(parsed2.mapName, { trackType: parsed2.trackType, trackNum: parsed2.trackNum });
    if (!parsed2.pageUrl) {
      parsed2.embedUnavailableReason = "Direct external .mtv/.json URLs cannot be embedded in the on-site /replay/ viewer unless they come from Momentum's CDN.";
    }
    return parsed2;
  }
  const pageRes = await smartFetch(input);
  const contentType = (pageRes.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("octet-stream") || contentType.includes("application/json")) {
    const buf = await pageRes.arrayBuffer();
    const parsed2 = parseReplay(buf, input.split("/").pop() || "replay");
    parsed2.sourceUrl = input;
    parsed2.closestPageUrl = buildClosestSiteUrl(parsed2.mapName, { trackType: parsed2.trackType, trackNum: parsed2.trackNum });
    parsed2.embedUnavailableReason = "This URL returned a raw replay file with no Momentum CDN hash or /replay/ page.";
    return parsed2;
  }
  const html = await pageRes.text();
  const hash = extractReplayHashFromHtml(html);
  if (!hash) {
    throw new Error("Found the page, but could not automatically extract a Momentum Mod replay hash from its HTML (it may load dynamically via client-side JavaScript). Paste the direct cdn.momentum-mod.org/runs/<hash> download link or drop the .mtv file directly.");
  }
  const lowerHash = hash.toLowerCase();
  const cdnUrl = `${MOMENTUM_CDN_BASE}${lowerHash}`;
  const parsed = await fetchAndParseMtv(cdnUrl, input.split("/").pop() || lowerHash.slice(0, 8));
  parsed.sourceUrl = input;
  parsed.cdnUrl = cdnUrl;
  parsed.replayHash = lowerHash;
  parsed.pageUrl = buildSiteViewerUrl({ mapName: parsed.mapName, trackType: parsed.trackType, trackNum: parsed.trackNum, replayHash: lowerHash, gamemode: parsed.gamemode }) || input;
  return parsed;
}
function attachHashViewerMeta(parsed, hash, cdnUrl) {
  parsed.replayHash = hash;
  parsed.cdnUrl = cdnUrl;
  parsed.pageUrl = buildSiteViewerUrl({ mapName: parsed.mapName, trackType: parsed.trackType, trackNum: parsed.trackNum, replayHash: hash, gamemode: parsed.gamemode });
  parsed.closestPageUrl = buildClosestSiteUrl(parsed.mapName, { trackType: parsed.trackType, trackNum: parsed.trackNum });
  if (!parsed.pageUrl) {
    parsed.embedUnavailableReason = "This replay file did not contain a valid map name in its header, so a /replay/<map>?run=<hash> viewer URL could not be built.";
  }
  return parsed;
}
function parseSiteReplayUrl(input) {
  let url;
  try {
    const here = typeof window !== "undefined" ? window.location.href : "https://www.ibemeowing.xyz/";
    if (/^https?:\/\//i.test(input)) url = new URL(input);
    else if (input.startsWith("/replay/")) url = new URL(input, here);
    else return null;
  } catch {
    return null;
  }
  const ownHost = typeof window !== "undefined" ? window.location.hostname : "";
  if (!SITE_REPLAY_HOSTS.has(url.hostname) && url.hostname !== ownHost) return null;
  return SITE_REPLAY_PATH_REGEX.test(url.pathname) ? url : null;
}
function normalizeSiteTrack(m) {
  if (m[2]) return "wr";
  const raw = (m[3] || "pb").toLowerCase();
  if (/^[sb][1-9]\d?\/wr$/.test(raw)) return raw.replace("/", "_");
  return raw;
}
function siteApiOrigin(url) {
  if (typeof window !== "undefined" && /^https?:$/i.test(window.location.protocol)) {
    const ownHost = window.location.hostname;
    if (url.hostname === ownHost || SITE_REPLAY_HOSTS.has(url.hostname) && SITE_REPLAY_HOSTS.has(ownHost)) {
      return window.location.origin;
    }
  }
  return url.origin;
}
async function siteReplayFile(apiOrigin, hash) {
  if (typeof window !== "undefined" && apiOrigin === window.location.origin) {
    for (const path of [`/surf-runs/${hash}.mtv`, `/surf-runs/copy/${hash}.mtv`]) {
      try {
        const res = await fetch(path);
        if (res.ok) return await res.arrayBuffer();
      } catch {
      }
    }
  }
  try {
    return await (await smartFetch(`${apiOrigin}/api/surf?file=${hash}`)).arrayBuffer();
  } catch {
    return await (await smartFetch(`${MOMENTUM_CDN_BASE}${hash}`)).arrayBuffer();
  }
}
async function loadSiteReplay(url) {
  const m = SITE_REPLAY_PATH_REGEX.exec(url.pathname);
  const map = decodeURIComponent(m[1]);
  const track = normalizeSiteTrack(m);
  const isWr = track === "wr" || /^[sb][1-9]\d?_wr$/.test(track);
  const apiOrigin = siteApiOrigin(url);
  if (url.searchParams.has("run")) {
    const rawRun = (url.searchParams.get("run") || "").trim();
    if (!SHA1_REGEX.test(rawRun)) {
      throw new Error("Invalid ?run= replay hash (expected exactly 40 hex characters).");
    }
    const hash2 = rawRun.toLowerCase();
    const cdnUrl2 = `${MOMENTUM_CDN_BASE}${hash2}`;
    let info2 = null;
    try {
      const runRes = await smartFetch(`${apiOrigin}/api/surf?run=${encodeURIComponent(hash2)}&map=${encodeURIComponent(map)}`);
      info2 = await runRes.json();
      if (info2?.error) throw new Error(info2.error);
    } catch (err) {
      if (/HTTP 400|HTTP 403|HTTP 404|40 hex|CDN|isn't on Momentum/i.test(err?.message || "")) throw err;
    }
    const buf2 = await siteReplayFile(apiOrigin, hash2);
    const parsed2 = parseReplay(buf2, hash2.slice(0, 8));
    parsed2.sourceUrl = url.toString();
    parsed2.pageUrl = siteViewerUrl(url);
    parsed2.cdnUrl = cdnUrl2;
    parsed2.replayHash = hash2;
    if (info2?.title) parsed2.playerName = info2.title;
    return parsed2;
  }
  const params = new URLSearchParams({ share: map, track });
  const user = url.searchParams.get("user");
  if (user && !isWr) params.set("user", user);
  const shareRes = await smartFetch(`${apiOrigin}/api/surf?${params}`);
  const info = await shareRes.json();
  if (info.error || !info.replay) {
    throw new Error(info.error || `No replay found for ${map} (${track}).`);
  }
  const hash = String(info.replay).match(/[a-f0-9]{40}/i)?.[0]?.toLowerCase();
  if (!hash) throw new Error(`The replay for ${map} (${track}) has no usable file.`);
  const cdnUrl = `${MOMENTUM_CDN_BASE}${hash}`;
  const buf = await siteReplayFile(apiOrigin, hash);
  const parsed = parseReplay(buf, hash.slice(0, 8));
  parsed.sourceUrl = url.toString();
  parsed.pageUrl = siteViewerUrl(url);
  parsed.cdnUrl = cdnUrl;
  parsed.replayHash = hash;
  if (info.title) parsed.playerName = info.title;
  return parsed;
}
function siteViewerUrl(url) {
  const base = currentOrigin(url.origin);
  return `${base}${url.pathname}${url.search}`;
}
export function extractReplayHashFromHtml(html) {
  const cdn = html.match(CDN_RUN_REGEX);
  if (cdn) return cdn[1];
  const apiSurf = html.match(API_SURF_REGEX);
  if (apiSurf) return apiSurf[1];
  const steamCmd = html.match(/mom_replay_play(?:%20|\s+)([a-f0-9]{40})\.mtv/i);
  if (steamCmd) return steamCmd[1];
  return null;
}
export function inferWrUrlFromPageUrl(input, origin = null) {
  const raw = (input || "").trim();
  if (!raw) return null;
  let u;
  try {
    const base = origin || currentOrigin();
    if (/^https?:\/\//i.test(raw)) u = new URL(raw);
    else if (raw.startsWith("/replay/")) u = new URL(raw, base);
    else return null;
  } catch {
    return null;
  }
  const ownHost = typeof window !== "undefined" ? window.location.hostname : "";
  const originHost = origin ? new URL(origin).hostname : "";
  if (!SITE_REPLAY_HOSTS.has(u.hostname) && u.hostname !== ownHost && u.hostname !== originHost) {
    return null;
  }
  const m = SITE_REPLAY_PATH_REGEX.exec(u.pathname);
  if (!m) return null;
  const map = decodeURIComponent(m[1]).toLowerCase();
  const track = normalizeSiteTrack(m);
  if (track === "wr" || /^[sb][1-9]\d?_wr$/.test(track)) return null;
  const targetOrigin = origin ? String(origin).replace(/\/+$/, "") : u.origin;
  if (/^[sb][1-9]\d?$/.test(track)) {
    return `${targetOrigin}/replay/${map}/${track}/wr`;
  }
  return `${targetOrigin}/replay/${map}_wr`;
}
async function fetchAndParseMtv(url, label) {
  const res = await smartFetch(url);
  const buf = await res.arrayBuffer();
  const parsed = parseReplay(buf, label);
  parsed.sourceUrl = url;
  const match = url.match(CDN_RUN_REGEX);
  if (match) {
    parsed.replayHash = match[1].toLowerCase();
    parsed.cdnUrl = `${MOMENTUM_CDN_BASE}${parsed.replayHash}`;
  }
  return parsed;
}
async function resolveMomentumMap(mapName) {
  let exactMap = null;
  try {
    const directRes = await smartFetch(`${MOMENTUM_API_BASE}/maps/${encodeURIComponent(mapName)}`);
    const directData = await directRes.json();
    if (directData?.id) exactMap = directData;
  } catch {
  }
  if (!exactMap) {
    const mapLookupUrl = `${MOMENTUM_API_BASE}/maps?search=${encodeURIComponent(mapName)}&take=25`;
    const mapRes = await smartFetch(mapLookupUrl);
    const mapData = await mapRes.json();
    const maps = Array.isArray(mapData.data) ? mapData.data : [];
    exactMap = maps.find((m) => m.name?.toLowerCase() === mapName.toLowerCase()) || maps[0];
  }
  if (!exactMap || !exactMap.id) {
    throw new Error(`Map "${mapName}" was not found on the Momentum Mod API.`);
  }
  return exactMap;
}
export function groupEnds(total) {
  const x = Math.max(0, Math.floor(total));
  const g1 = Math.max(15, Math.floor(x * 2 / 100) + 10);
  const last = Math.min(x, Math.max(Math.round(x * 67 / 100), 100));
  const ladderEnd = Math.max(g1, Math.min(Math.max(x * 67 / 100, 100), last));
  const ends = [];
  let prev = 10;
  for (let i = 0; i < 6; i++) {
    const ideal = g1 * Math.pow(ladderEnd / g1, i / 5);
    prev = Math.max(prev, Math.min(last, Math.max(Math.round(ideal), prev + 5)));
    ends.push(prev);
  }
  return ends;
}
export async function fetchLeaderboardContext(mapName, { playerTime = 0, gamemode = 1, trackType = 0, trackNum = 1, style = 0 } = {}) {
  const map = await resolveMomentumMap(mapName);
  const base = `${MOMENTUM_API_BASE}/maps/${map.id}/leaderboard?gamemode=${gamemode}&trackType=${trackType}&trackNum=${trackNum}&style=${style}`;
  const page = async (skip, take) => {
    const res = await smartFetch(`${base}&skip=${skip}&take=${take}`);
    const body = await res.json();
    return { runs: Array.isArray(body.data) ? body.data : [], total: Number(body.totalCount) || 0 };
  };
  const first = await page(0, 1);
  const total = first.total;
  if (!first.runs.length || !total) throw new Error("No leaderboard runs found for this map.");
  const ends = groupEnds(total);
  const cuts = await Promise.all(ends.map((end) => page(end - 1, 1).then((p) => p.runs[0]?.time ?? null).catch(() => null)));
  const groups = ends.map((end, i) => ({ name: `G${i + 1}`, firstRank: (i ? ends[i - 1] : 10) + 1, lastRank: end, time: cuts[i] }));
  let rank = null;
  let nearby = [];
  if (playerTime > 0) {
    let lo = 0;
    let hi = total;
    while (lo < hi) {
      const mid = lo + hi >> 1;
      const t = (await page(mid, 1)).runs[0]?.time;
      if (typeof t === "number" && t < playerTime) lo = mid + 1;
      else hi = mid;
    }
    rank = lo + 1;
    const skip = Math.max(0, lo - 4);
    nearby = (await page(skip, 8)).runs.filter((r) => typeof r.time === "number").map((r) => ({ rank: r.rank, time: r.time, alias: r.user?.alias || "Unknown", hash: SHA1_REGEX.test(r.replayHash || "") ? r.replayHash.toLowerCase() : null, downloadUrl: r.downloadURL || null })).filter((r) => r.rank !== 1 && (r.hash || r.downloadUrl));
  }
  const wr = first.runs[0];
  return { total, wrTime: wr.time, wrName: wr.user?.alias || "World Record", groups, rank, nearby };
}
export async function fetchComparisonFromMomentumApi(mapName, { mode = "wr", playerTime = 0, gamemode = 1, trackType = 0, trackNum = 1, style = 0, preferRunHash = false } = {}) {
  if (!mapName || mapName === "unknown_map") {
    throw new Error("Map name is required to query the Momentum Mod leaderboard.");
  }
  const exactMap = await resolveMomentumMap(mapName);
  const groupMatch = /^g([1-6])$/.exec(mode);
  const take = mode === "wr" ? 1 : groupMatch ? 1 : 50;
  const lbBase = `${MOMENTUM_API_BASE}/maps/${exactMap.id}/leaderboard?gamemode=${gamemode}&trackType=${trackType}&trackNum=${trackNum}&style=${style}`;
  const lbRes = await smartFetch(`${lbBase}&take=${take}`);
  const lbData = await lbRes.json();
  let runs = Array.isArray(lbData.data) ? lbData.data : [];
  if (!runs.length) {
    throw new Error(`No leaderboard runs found for ${exactMap.name || mapName}.`);
  }
  if (groupMatch) {
    const end = groupEnds(Number(lbData.totalCount) || 0)[Number(groupMatch[1]) - 1];
    const gRes = await smartFetch(`${lbBase}&skip=${Math.max(0, end - 1)}&take=1`);
    const gData = await gRes.json();
    if (Array.isArray(gData.data) && gData.data.length) runs = gData.data;
    else throw new Error(`Could not find the G${groupMatch[1]} cutoff run on this leaderboard.`);
  }
  let targetRun = runs[0];
  if (mode === "close" && playerTime > 0 && runs.length > 1) {
    const idealTargetTime = playerTime * 0.95;
    const total = Number(lbData.totalCount) || 0;
    const lastTime = runs[runs.length - 1]?.time;
    if (runs.length === take && total > take && typeof lastTime === "number" && lastTime < idealTargetTime) {
      const at = async (skip, n = 1) => {
        const d = await (await smartFetch(`${lbBase}&skip=${skip}&take=${n}`)).json();
        return Array.isArray(d.data) ? d.data : [];
      };
      let lo = take;
      let hi = total;
      while (lo < hi) {
        const mid = lo + hi >> 1;
        const t = (await at(mid))[0]?.time;
        if (typeof t === "number" && t < idealTargetTime) lo = mid + 1;
        else hi = mid;
      }
      const near = await at(Math.max(0, lo - 1), 2).catch(() => []);
      if (near.length) runs = near;
    }
    const fasterRuns = runs.filter((r) => typeof r.time === "number" && r.time < playerTime);
    if (fasterRuns.length > 0) {
      targetRun = fasterRuns.reduce((best, r) => Math.abs(r.time - idealTargetTime) < Math.abs(best.time - idealTargetTime) ? r : best);
    }
  }
  const rawHash = SHA1_REGEX.test(targetRun.replayHash || "") ? targetRun.replayHash.toLowerCase() : null;
  const downloadUrl = targetRun.downloadURL || (rawHash ? `${MOMENTUM_CDN_BASE}${rawHash}` : null);
  if (!downloadUrl) {
    throw new Error("Selected leaderboard run does not include a replay download URL.");
  }
  const parsed = await fetchAndParseMtv(downloadUrl, mode === "wr" ? "WR" : `Rank #${targetRun.rank || "?"}`);
  parsed.leaderboardRank = targetRun.rank || 1;
  if (targetRun.user?.alias) parsed.playerName = targetRun.user.alias;
  const resolvedMap = exactMap.name || parsed.mapName || mapName;
  const userId = targetRun.user?.id ?? targetRun.userID ?? null;
  const replayHash = parsed.replayHash || rawHash || (downloadUrl.match(CDN_RUN_REGEX)?.[1]?.toLowerCase() ?? null);
  const isWrRun = mode === "wr" || targetRun.rank === 1;
  parsed.userId = userId;
  parsed.replayHash = replayHash;
  parsed.cdnUrl = downloadUrl;
  parsed.closestPageUrl = buildClosestSiteUrl(resolvedMap, { trackType, trackNum, isWr: isWrRun });
  parsed.pageUrl = buildSiteViewerUrl({ mapName: resolvedMap, trackType, trackNum, isWr: isWrRun, userId, replayHash, preferRunHash: preferRunHash || Number(style) !== 0, gamemode });
  if (!parsed.pageUrl) {
    parsed.embedUnavailableReason = "This leaderboard run did not include a valid map name, Momentum user ID, or 40-character CDN replay hash.";
  }
  return parsed;
}
