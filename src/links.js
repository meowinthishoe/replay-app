// What's typed (or pasted) in the app's search box → where it goes:
//   { path }  a page of the app      { hash }  a replay file, by its hash      { open }  a link for the browser
import { mapHas, otherName, toMomentum } from "../site/public/port/map-names.js";
// the app's own links, which the browser extension's button opens (extension/page.js): surfapp://run/<a replay's hash>. Any
// website can open one, so a run is all they can say
export const SCHEME = "surfapp";
export const isAppLink = (text) => /^surfapp:/i.test(text);
const MAP = /^[\w.-]{1,64}$/;
const seg = (s) => encodeURIComponent(s);
export const mapPath = (map) => `/surf/map/${seg(map.toLowerCase())}`;
export const playerPath = (who) => `/surf?stats=${seg(who)}&alone`;

export const isSite = (host) => /^(?:www\.)?ibemeowing\.xyz$/i.test(host);
// the pages of the site the app has
export const isAppPath = (path) => /^\/(?:(?:surf|replays?|replayanalyzer)(?:\/|$)|port\/?(?:\?|$))/i.test(path);
// the same page under the address src/pages.js knows it by: the site has /replays for /replay too, and takes capitals
const plain = (path) => path.replace(/^\/(?:surf|replays?|replayanalyzer|port)(?=[/?]|$)/i, (s) => s.toLowerCase().replace(/^\/replays$/, "/replay"));
// a replay (or the analyzer) is open there: its files are in use
export const isReplay = (path) => /^\/(?:replay\/[^/]|replayanalyzer(?:\/|$))/i.test(path);
// Surfport (ksf maps for Momentum Mod) has an address of its own on the web: port.ibemeowing.xyz[/maps/surf_x or ?map=x]
export const isPort = (host) => /^port(?:er)?\.ibemeowing\.xyz$/i.test(host);
export function portPath(url) {
  const map = /^\/maps\/(surf_[\w-]{1,75})\/?$/i.exec(url.pathname)?.[1] || url.searchParams.get("map");
  return map ? `/port?map=${seg(map.slice(0, 200))}` : "/port";
}

// An address that names nobody ("/replay/surf_x" is a pb, "/surf/map/surf_x" a map with a pb on it) means whoever's
// site or app it's opened in. With a name on it, it's the same player's everywhere.
const OWN_RUN = /^\/replay\/(?!ksf\/)(?![^/]*_wr(?:\/|$))[\w.-]{1,64}(?:\/(?:pb|[sb]\d{1,2}))?\/?$/i;
export function withPlayer(path, id) {
  const [page, search = ""] = path.split("?"), q = new URLSearchParams(search);
  const key = OWN_RUN.test(page) && !q.has("run") ? "user" : /^\/surf\/map\/[\w.-]{1,64}\/?$/i.test(page) ? "player" : null;
  if (id == null || !key || q.has(key)) return path;
  return `${path}${search ? "&" : path.includes("?") ? "" : "?"}${key}=${id}`;
}
export const isOwnRun = (path) => OWN_RUN.test(path.split("?")[0]) && withPlayer(path, 0) !== path;
// a link copied in the app, for the site: there, one without a name is the site owner's
export function linkFor(text, id) {
  const m = /^(https:\/\/(?:www\.)?ibemeowing\.xyz)(\/\S*)$/i.exec(text);
  return m ? m[1] + withPlayer(m[2], id) : text;
}

// a map's page on ksf.surf → the app's own page for it (src/ksf-map-page.js), or null. That one's link to the real one ends in #web
export function ksfMapPage(url) {
  const map = /^(?:www\.)?ksf\.surf$/i.test(url.hostname) && url.hash !== "#web" && /^\/maps\/([\w.-]{1,64})\/?$/.exec(url.pathname)?.[1];
  return map ? `/surf?ksf-map=${seg(map.toLowerCase())}` : null;
}

// ── /surf is two pages in the app: momentum mod's half, and ksf's (/surf?ksf), whose tools have one each too ──
const TOOLS = ["find-your-stats", "stats", "pb", "compare", "vs", "recommend", "completion", "in-depth", "replay-finder", "replay-analyzer"];
const KSF = { "ksf-parses": "parses", "ksf-parses-player": "parses", "ksf-compare": "compare", "ksf-stats": "player", "ksf-recommend": "recommend", "ksf-completion": "completion", "ksf-in-depth": "in-depth" };
const surfQuery = (path) => (/^\/surf\/?(?:\?|$)/i.test(path) ? new URLSearchParams(path.split("?")[1]) : null);
// → "momentum", or ksf's "mine" or one of its tools
export function partOf(path) {
  const q = surfQuery(path), tool = q && Object.keys(KSF).find((k) => q.has(k));
  if (tool) return KSF[tool];
  return !q?.has("ksf") ? "momentum" : Object.values(KSF).includes(q.get("ksf")) ? q.get("ksf") : "mine";
}
// the players followed, on a page of the app's own (src/following.html)
export const isFollowing = (path) => !!surfQuery(path)?.has("following");
// the pages of its own (src/pages.js OWN)
export const OWN_PAGES = ["since", "following", "rivals", "my-replays", "faster", "diary", "tonight", "points-plan", "at-risk", "my-level", "my-week", "map-lists", "year", "ksf-servers", "map-of-the-day", "tier-planner", "time-played", "notifications", "before-1.0", "milestones", "bonus-hunter", "challenge", "ksf-map", "second-screen"];
export const ownPage = (path) => OWN_PAGES.find((k) => surfQuery(path)?.has(k)) || null;
// the pages that are about me: my stats, the search in my maps, and ksf's "you vs me"
export const needsMe = (path) => {
  const q = surfQuery(path), part = partOf(path);
  if (isFollowing(path) || ["my-replays", "diary", "map-lists", "ksf-servers", "map-of-the-day", "notifications", "before-1.0", "ksf-map", "second-screen"].includes(ownPage(path))) return false;
  if (!q || part !== "momentum") return part === "mine" || part === "compare";
  return ![...q.keys()].some((k) => TOOLS.includes(k) || k === "map" || k === "map-page");
};
// a link → the address it has here. To a tool, that's its own page: a ksf tool's says which one it is (its box, once cleared, leaves nothing else in the
// address), and momentum's tools, which are under my stats, are on their own when nobody said who they are
export function placed(link, somebody = true) {
  const path = plain(link);
  const q = surfQuery(path), part = partOf(path);
  if (!q) return path;
  if (part !== "momentum") return q.has("ksf") ? path : `${path}&ksf=${part}`;
  return !somebody && TOOLS.some((k) => q.has(k)) && !q.has("alone") ? `${path}&alone` : path;
}

export function destination(typed, maps = []) {
  const text = String(typed || "").trim();
  if (!text) return null;
  if (/^[0-9a-f]{40}$/i.test(text)) return { hash: text.toLowerCase() };
  if (isAppLink(text)) {
    const run = /^surfapp:\/\/run\/([0-9a-f]{40})\/?$/i.exec(text);
    return run && { hash: run[1].toLowerCase() };
  }
  let url = null;
  if (/^(?:https?:\/\/|www\.)/i.test(text) || isPort(text) || /^[\w-]+(?:\.[\w-]+)+\/\S/.test(text)) {
    try {
      url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    } catch {}
  }
  if (url) {
    const host = url.hostname.toLowerCase(), path = url.pathname;
    if (isSite(host)) return isAppPath(path) ? { path: plain(path) + url.search } : { open: url.href };
    if (isPort(host)) return { path: portPath(url) };
    if (host === "cdn.momentum-mod.org") {
      const run = /^\/runs\/([0-9a-f]{40})$/i.exec(path);
      if (run) return { hash: run[1].toLowerCase() };
    }
    if (/(?:^|\.)momentum-mod\.org$/.test(host)) {
      const map = /^\/maps\/([\w.-]{1,64})\/?$/.exec(path);
      if (map) return { path: mapPath(map[1]) };
    }
    if (/(?:^|\.)ksf\.surf$/.test(host)) {
      const ksf = /^\/(replays|maps)\/([\w.-]{1,64})(?:\/([\w.-]{1,120}\.rec))?\/?$/i.exec(path);
      if (ksf) return { path: `/replay/ksf/${seg(ksf[2].toLowerCase())}${ksf[3] ? `/${seg(ksf[3])}` : ""}` };
      const player = /^\/players\/([\w:]{1,40})/i.exec(path);
      if (player) return { path: `/surf?ksf-stats=${seg(player[1])}` };
    }
    // (a Steam or Momentum profile: that player's stats)
    if (/(?:^|\.)(?:momentum-mod\.org|steamcommunity\.com|s\.team)$/.test(host)) return { path: playerPath(url.href) };
    return { open: url.href };
  }
  // "surf_surreal wr": straight to the world record's replay
  const wr = /^([\w.-]{1,60})(?:\s+|_)wr$/i.exec(text);
  const known = (name) => {
    const low = name.toLowerCase();
    return maps.find((m) => m.toLowerCase() === low) || maps.find((m) => m.toLowerCase() === `surf_${low}`)
      // (ksf's name for a map of momentum's: sofia_fix is surf_sofia)
      || maps.find((m) => otherName(m) === low || otherName(m) === `surf_${low}`)
      || (/^surf_[\w.-]+$/.test(low) && MAP.test(low) ? toMomentum(low) : null);
  };
  if (wr && known(wr[1])) return { path: `/replay/${seg(known(wr[1]).toLowerCase())}_wr` };
  // (names have no spaces: "aircontrol ksf" is surf_aircontrol_ksf)
  const map = known(text) || known(text.replace(/\s+/g, "_"));
  return { path: map ? mapPath(map) : playerPath(text) };
}

// how many letters are wrong, missing, too many or the wrong way round, up to `most` (more than that: Infinity)
function typos(a, b, most) {
  if (Math.abs(a.length - b.length) > most) return Infinity;
  let before = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > most) return Infinity;
    [before, last] = [last, row];
  }
  return last[b.length] <= most ? last[b.length] : Infinity;
}
const CLOSE = 3; // maps to suggest for something that's in no name

// the maps to suggest for what's typed: names that start with it first. When it's in none, the ones it's a typo of
export function suggest(typed, maps, max = 8) {
  const low = String(typed || "").trim().toLowerCase().replace(/\s+/g, "_").replace(/^surf_/, "");
  if (low.length < 2 || /[/:]/.test(low)) return [];
  const bare = (m) => m.toLowerCase().replace(/^surf_/, "");
  const found = maps.filter((m) => bare(m).includes(low) || mapHas(bare(m), low));
  if (found.length) return found.sort((a, b) => (bare(b).startsWith(low) - bare(a).startsWith(low)) || (a < b ? -1 : 1)).slice(0, max);
  // ("suf_mesa")
  const [, word, rest] = /^([a-z]{3,5})_(.+)$/.exec(low) || [];
  if (word && typos(word, "surf", 1) <= 1) return suggest(rest, maps, max);
  const most = low.length < 4 ? 0 : low.length < 7 ? 1 : 2;
  if (!most) return [];
  // (the whole name, or its start while it's still being typed)
  return maps.map((m) => ({ m, off: Math.min(typos(low, bare(m), most), typos(low, bare(m).slice(0, low.length), most) + 0.5) })).filter((x) => x.off < Infinity)
    .sort((a, b) => a.off - b.off || (a.m < b.m ? -1 : 1)).slice(0, Math.min(max, CLOSE)).map((x) => x.m);
}
