// What the app says by itself, as notifications of the computer, also while only its tray icon is there: new pbs of the
// players followed and when they get on ksf, a record or top 10 place of mine that's gone, new records on maps I watch, goals
// that are done, new maps, and ksf servers playing a map to go for. Everything is asked and worked out here (Momentum Mod,
// ksf.surf, the app's own database), never on the site.
import { GAMES, keyOf, steam64 } from "./following.js";
import { clock } from "./clock.js";
import { pointsIn } from "./pace.js";
import { friendsOn, joinable } from "./servers.js";
import { dayOf, streakOf } from "./session.js";

const MINUTE = 60000, SERVERS_EVERY = 5 * MINUTE, MINE_EVERY = 30 * MINUTE;
const LATE = "23:54"; // the reminder about days in a row is looked at every five minutes: later than this, the day could be over before the next look
const AGAIN = 3 * 3600000; // the same map on the same server
const GONE = 45 * MINUTE; // somebody who was on ksf less than this ago hasn't just got on
const RECORDS = 120, HAIR = 0.0015; // maps watched that are looked at in one go, on each game · (ksf's records come rounded)
const TOP = 10, AT_ONCE = 3; // (more than that at once: one notification for all of them)
const NAMES = { momentum: "momentum mod", ksf: "ksf" };
const short = (s) => `${Math.abs(s).toFixed(3).replace(/\.?0+$/, "")} s`;

// a ksf label → the place, for the ones in the top 10
export const placeOf = (label) => (label === "wr" ? 1 : Number(/^rank (\d+)$/.exec(label || "")?.[1]) || (label ? Infinity : null));
// what a goal of the site's is called (public/surf.js goalText)
export function goalText(g) {
  const place = { top10: "top 10", wr: "the wr" }[g.place] || g.place, m = Math.floor(g.secs / 60), s = (g.secs % 60).toFixed(3).replace(/\.000$/, "");
  if (g.kind === "place") return `${place} on ${g.map}`;
  if (g.kind === "time") return `under ${m ? `${m}:${s.padStart(s.includes(".") ? 6 : 2, "0")}` : s} on ${g.map}`;
  return g.kind === "points" ? `reach ${g.value.toLocaleString("en-US")} points` : `finish ${g.value.toLocaleString("en-US")} maps`;
}
export const goalKey = (g) => (g.kind === "place" ? `${g.map}:${g.place}` : g.map);
// → true, false, or null: not known right now
export function goalDone(g, answers, mine, sys = "mm") {
  if (g.kind === "place" || g.kind === "time") {
    const a = answers?.[goalKey(g)];
    if (!a || a.error || a.missing) return null;
    return g.kind === "place" ? !!a.done : !!a.pb && a.pb.secs <= g.secs;
  }
  const n = goalCount(g, mine, sys);
  return n == null ? null : n >= g.value;
}
// how many points or maps I have, for a goal about those, or null: not known right now
export function goalCount(g, mine, sys = "mm") {
  const m = mine?.momentum;
  if (!m || m.error || m.pending > 0) return null;
  const n = g.kind === "maps" ? m.stats?.mapsCompleted : pointsIn(mine, sys)?.total;
  return typeof n === "number" ? n : null;
}

export class Alerts {
  // settings: src/settings.js · following: src/following.js · ask(path): an answer of /api/surf's, worked out here
  // tops(ids): my places on Momentum's leaderboards → [{ id, map, rank }] (rank null: not on it any more), for the maps
  // I'm in the top 10 of and the ones with these ids · servers(): what ksf's servers are playing (src/servers.js)
  // newMaps(known): the maps on Momentum, and which are new (src/records.js) · tell({ kind, title, body, open, join }): shows one
  // lists: my own lists of maps, and the ones I watch (src/lists.js) · online(): the text of ksf's servers page
  // playedDays(): a Set of the days I played (src/session.js dayOf), or null: it can't be told
  // records({ momentum: maps, ksf: maps }, soon): who has the record on these now, soon: before other work (src/worker.js)
  constructor({ settings, following, ask, tops, servers, newMaps, tell, lists = null, online = null, records = null, playedDays = null, now = Date.now }) {
    Object.assign(this, { settings, following, ask, tops, servers, newMaps, tell, lists, online, recordsOn: records, playedDays, now });
    this.busy = new Set();
    this.redo = new Set(); // what's looked at once more when it's done: it changed meanwhile
    this.looked = -Infinity; // for new maps
  }
  start() {
    const each = (what, first, every) => {
      const go = () => this.#once(what);
      setTimeout(go, first).unref?.();
      setInterval(go, every).unref?.();
    };
    each("onServers", 20000, SERVERS_EVERY);
    each("friends", 25000, 3 * MINUTE);
    each("places", 90000, MINE_EVERY);
    each("records", 120000, MINE_EVERY);
    each("goals", 60000, MINE_EVERY);
    each("maps", 40000, MINE_EVERY);
    each("streak", 50000, 5 * MINUTE);
  }
  // (one that's slow isn't started twice; one that failed is tried again the next time)
  async #once(what, how) {
    if (this.busy.has(what)) return;
    this.busy.add(what);
    try {
      await this[what](how);
    } catch (err) {
      console.error(`alerts (${what}):`, err.message);
    } finally {
      this.busy.delete(what);
    }
    if (what === "records" && !how && this.again) await this.watching();
    if (this.redo.delete(what)) await this.#once(what);
  }
  on(what) {
    return this.settings.get("alerts")?.[what] !== false;
  }
  // what was told already, kept with the settings
  #told(part) {
    return this.settings.get("told")?.[part] || {};
  }
  #tell(part, value) {
    this.settings.set({ told: { ...this.settings.get("told"), [part]: value } });
  }

  // ── the players followed: src/following.js has looked ──
  people() {
    const told = this.#told("people"), next = {}, news = [];
    for (const p of this.following.people) {
      const key = keyOf(p);
      next[key] = {};
      for (const g of GAMES) {
        const rows = this.following.rows(p, g), was = told[key]?.[g] ?? p.seen[g];
        next[key][g] = rows.reduce((t, r) => Math.max(t, r.date || 0), was);
        for (const r of rows) if (r.date > Math.max(was, p.seen[g])) news.push({ p, r });
      }
    }
    if (JSON.stringify(next) !== JSON.stringify(told)) this.#tell("people", next);
    if (!this.on("people") || !news.length) return;
    if (news.length > AT_ONCE) {
      const names = [...new Set(news.map((n) => n.p.name))], beat = news.filter((n) => n.r.vs?.diff > 0).length;
      return this.tell({ kind: beat ? "beat" : "people", title: `${news.length} new pbs`, body: `by ${names.slice(0, 4).join(", ")}${names.length > 4 ? ` and ${names.length - 4} more` : ""}${beat ? `\n${beat} of them beat your time` : ""}`, open: "/surf?following" });
    }
    for (const { p, r } of news.sort((a, b) => a.r.date - b.r.date)) {
      const place = r.rank === 1 ? "the wr" : r.rank ? `#${r.rank.toLocaleString("en-US")}` : r.group, d = r.vs?.diff;
      this.tell({
        kind: d > 0 ? "beat" : "people",
        title: d > 0 ? `${p.name} beat your time on ${r.map}` : `${p.name}: new pb on ${r.map}`,
        body: [[r.time, place, NAMES[g(r)]].filter(Boolean).join(" · "), d > 0 ? `${short(d)} faster than you` : d < 0 ? `${short(d)} behind you` : ""].filter(Boolean).join("\n"),
        open: "/surf?following",
      });
    }
  }

  // ── the players followed getting on a ksf server ── (told: when each was last seen there)
  async friends() {
    const me = this.settings.get("me")?.steam, people = this.following.people.filter((p) => p.steam);
    if (!this.online || !people.length || !this.on("friends")) return;
    const text = await this.online(), there = friendsOn(text, people, keyOf, this.now()), mine = me && friendsOn(text, [{ steam: me, name: "" }], () => "", this.now())[0]?.address;
    const told = this.#told("friends"), next = Object.fromEntries(Object.entries(told).filter(([, at]) => this.now() - at < GONE));
    // (with me on the same server: I know)
    const fresh = there.filter((p) => next[p.key] == null && p.address !== mine);
    for (const p of there) next[p.key] = this.now();
    if (JSON.stringify(next) !== JSON.stringify(told)) this.#tell("friends", next);
    if (fresh.length > AT_ONCE) return this.tell({ kind: "friends", title: `${fresh.length} players you follow are on ksf`, body: fresh.map((p) => `${p.who}: ${p.map}`).join(", ").slice(0, 200), open: "/surf?following" });
    for (const p of fresh) {
      const can = joinable(p);
      this.tell({ kind: "friends", title: `${p.who} is on ksf`, body: `${p.map}${p.tier == null ? "" : ` (t${p.tier})`} on ${p.name}${p.players == null ? "" : ` · ${p.players} player${p.players === 1 ? "" : "s"}`}`, open: "/surf?following", ...(can && { join: p.address }) });
    }
  }

  // ── new records on the maps I watch ── (told: each game's maps → { time: the record when it was looked at, at: when })
  // look: only what isn't known yet, so that what's new is from now on (a map was just added)
  async records({ look = false } = {}) {
    const wanted = this.lists?.watched;
    if (!wanted || !this.recordsOn || !this.on("records") || !GAMES.some((g) => wanted[g].size)) return;
    const was = this.#told("records"), known = (g, map) => was[g]?.[map];
    // (the ones that weren't looked at for the longest first)
    const now = await this.recordsOn(Object.fromEntries(GAMES.map((g) => [g, [...wanted[g].keys()].filter((m) => !look || !known(g, m)).sort((a, b) => (known(g, a)?.at || 0) - (known(g, b)?.at || 0)).slice(0, RECORDS)])), look);
    const next = {}, me = this.settings.get("me"), news = [];
    for (const g of GAMES) {
      next[g] = Object.fromEntries(Object.entries(this.#told("records")[g] || {}).filter(([m]) => wanted[g].has(m)));
      for (const [map, r] of Object.entries(now?.[g] || {})) {
        if (!r) continue;
        const before = next[g][map];
        next[g][map] = { time: r.time, at: this.now() };
        // (a record that got slower was taken away)
        if (!before || r.time > before.time - HAIR) continue;
        // (ksf's list of maps doesn't say who: its leaderboard does)
        const [top] = g === "ksf" ? (await this.ask(`/api/surf?ksf-board=${encodeURIComponent(map)}&now=1`).catch(() => null))?.rows || [] : [], who = top && top.time < r.time + HAIR ? top : null;
        if (g === "ksf" ? who && me?.steam && steam64(who.steam) === me.steam : me && r.user === me.id) continue;
        news.push({ game: g, map, time: r.time, name: r.name || who?.player || "", before: before.time, from: wanted[g].get(map) });
      }
    }
    this.#tell("records", next);
    if (news.length > AT_ONCE) return this.tell({ kind: "records", title: `${news.length} new records on maps you watch`, body: news.map((r) => r.map).join(", ").slice(0, 200), open: "/surf?map-lists" });
    for (const r of news) this.tell({ kind: "records", title: `new record on ${r.map}`, body: `${clock(r.time)}${r.name ? ` by ${r.name}` : ""}, ${short(r.before - r.time)} faster than the one before\n${NAMES[r.game]}${r.from ? ` · it's on “${r.from}”` : ""}`, open: r.game === "ksf" ? `/surf?ksf-map=${encodeURIComponent(r.map)}` : `/surf/map/${encodeURIComponent(r.map)}` });
  }
  // (while the ones there are being looked at: right after)
  async watching() {
    if (this.busy.has("records")) return void (this.again = true);
    do {
      this.again = false;
      await this.#once("records", { look: true });
    } while (this.again);
  }

  // ── my records and top 10 places ──
  async places() {
    const me = this.settings.get("me");
    if (!me || !this.on("places")) return;
    const had = this.#told("places"), was = had.who === me.id ? had : { who: me.id };
    const next = { who: me.id, momentum: was.momentum, ksf: was.ksf }, lost = [];
    // (rank: null when it's not known what happened, like a map whose leaderboard was cleared: then it's only forgotten)
    const look = (game, map, before, rank) => rank != null && rank > before && (before === 1 || (before <= TOP && rank > TOP)) && lost.push({ game, map, before, rank });
    const mine = await this.tops(Object.keys(was.momentum || {}).map(Number)).catch(() => null);
    if (mine) {
      next.momentum = {};
      for (const { id, map, rank, failed } of mine) {
        const before = was.momentum?.[id];
        if (failed) {
          if (before) next.momentum[id] = before;
          continue;
        }
        if (before) look("momentum", map, before.rank, rank);
        if (rank != null && rank <= TOP) next.momentum[id] = { map, rank };
      }
    }
    const ksf = me.steam ? (await this.ask(`/api/surf?ksf=${me.steam}&now=1`).catch(() => null))?.maps?.list : null;
    if (ksf?.length) {
      next.ksf = {};
      const now = new Map(ksf.map((m) => [m.map, placeOf(m.label)]));
      for (const [map, before] of Object.entries(was.ksf || {})) look("ksf", map, before, now.get(map) ?? null);
      for (const [map, rank] of now) if (rank != null && rank <= TOP) next.ksf[map] = rank;
    }
    if (this.settings.get("me")?.id !== me.id) return; // (somebody else by now)
    this.#tell("places", next);
    if (lost.length > AT_ONCE) return this.tell({ kind: "places", title: `you lost ${lost.length} top places`, body: lost.map((l) => l.map).join(", ").slice(0, 200), open: "/surf" });
    for (const l of lost) {
      const at = Number.isFinite(l.rank) ? `you're #${l.rank} now` : "you're out of the top 10 now";
      this.tell({ kind: "places", title: l.before === 1 ? `your record on ${l.map} was beaten` : `you're out of the top 10 on ${l.map}`, body: `${l.before === 1 ? at : `#${l.before} before${Number.isFinite(l.rank) ? `, #${l.rank} now` : ""}`} · ${NAMES[l.game]}`, open: l.game === "ksf" ? "/surf?ksf" : `/surf/map/${encodeURIComponent(l.map.toLowerCase())}` });
    }
  }

  // ── goals (the page keeps them, and tells the app: src/page.js) ──
  setGoals({ list, sys }) {
    const who = this.settings.get("me")?.id;
    if (who == null || !Array.isArray(list)) return;
    const ok = list.slice(0, 12).filter((g) => g && typeof g.id === "string" && ((/^(?:place|time)$/.test(g.kind) && /^[a-z0-9_.-]{1,64}$/.test(g.map || "")) || (/^(?:points|maps)$/.test(g.kind) && g.value > 0)));
    const goals = { who, sys: /^\w{1,8}$/.test(sys || "") ? sys : "mm", list: ok };
    if (JSON.stringify(goals) === JSON.stringify(this.settings.get("goals"))) return;
    this.settings.set({ goals });
    if (this.busy.has("goals")) this.redo.add("goals");
    else this.#once("goals");
  }
  // (told: each goal's id → whether it was done the last time. One that's done already when it's first looked at is no news)
  async goals() {
    const me = this.settings.get("me"), { who, list = [], sys } = this.settings.get("goals") || {};
    if (!me || who !== me.id || !this.on("goals")) return;
    const told = this.#told("goals"), left = list.filter((g) => told[g.id] !== true);
    const next = Object.fromEntries(list.filter((g) => g.id in told).map((g) => [g.id, told[g.id]]));
    const keys = [...new Set(left.filter((g) => g.map).map(goalKey))].sort(), total = left.some((g) => !g.map);
    const [maps, mine] = await Promise.all([
      keys.length ? this.ask(`/api/surf?goals=${encodeURIComponent(keys.join(","))}`).catch(() => null) : null,
      total ? this.ask("/api/surf").catch(() => null) : null,
    ]);
    for (const g of left) {
      const done = goalDone(g, maps?.goals, mine, sys);
      if (done == null) continue;
      if (done && g.id in told) this.tell({ kind: "goals", title: "goal done!", body: goalText(g), open: g.map ? `/surf/map/${encodeURIComponent(g.map)}` : "/surf" });
      next[g.id] = done;
    }
    if (JSON.stringify(next) !== JSON.stringify(told)) this.#tell("goals", next);
  }

  // ── new maps on Momentum ── (told: the ids there were, and the last new ones, which src/since.js shows as well)
  maps() {
    return (this.looking ??= (async () => {
      const told = this.#told("maps"), known = Array.isArray(told.ids) ? told.ids : null;
      const { ids, news } = await this.newMaps(known);
      this.looked = this.now();
      if (!known || ids.length !== known.length) this.#tell("maps", { ids, news: [...news.map((m) => ({ ...m, at: this.now() })), ...(told.news || [])].slice(0, 40) });
      if (!news.length || !this.on("maps")) return;
      if (news.length > AT_ONCE) return this.tell({ kind: "maps", title: `${news.length} new maps on momentum mod`, body: news.map((m) => m.map).join(", ").slice(0, 200), open: "/surf/maps" });
      for (const m of news) this.tell({ kind: "maps", title: `new map: ${m.map}`, body: [m.tier && `tier ${m.tier}`, m.stages ? `${m.stages} stages` : "linear", !m.ranked && "unranked", "momentum mod"].filter(Boolean).join(" · "), open: `/surf/map/${encodeURIComponent(m.map.toLowerCase())}` });
    })().finally(() => (this.looking = null)));
  }
  // (for a page: not when that was just done)
  async lookForMaps() {
    if (this.now() - this.looked > 5 * MINUTE) await this.maps();
  }

  // ── my days in a row are about to end ── at the time picked, once a day (told: the last day it was)
  async streak() {
    const { on, at } = this.settings.get("streak") || {}, now = new Date(this.now()), day = dayOf(this.now());
    if (!on || !this.playedDays || `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}` < (at < LATE ? at : LATE) || this.#told("streak").day === day) return;
    const days = await this.playedDays();
    if (!days) return;
    this.#tell("streak", { day });
    const { n, today } = streakOf(days, this.now());
    if (n >= 2 && !today) this.tell({ kind: "streak", title: `${n} days in a row so far`, body: "you haven't surfed today yet: one finished map keeps it going", open: "/surf?tonight" });
  }

  // ── ksf's servers: maps on my list, and ones I haven't finished in the tiers picked ──
  async onServers() {
    const tiers = this.settings.get("serverTiers") || [], listed = this.lists?.alerts || new Map(), names = new Set([...(this.settings.get("serverMaps") || []), ...listed.keys()]), me = this.settings.get("me");
    if (!tiers.length && !names.size) return;
    const told = Object.fromEntries(Object.entries(this.#told("servers")).filter(([, at]) => this.now() - at < AGAIN));
    const fresh = (await this.servers()).filter((s) => joinable(s) && !told[`${s.address} ${s.map}`]);
    // (one map can be on two servers: the one with more on it)
    const each = (list) => [...list].sort((a, b) => (b.players || 0) - (a.players || 0)).filter((s, i, all) => all.findIndex((x) => x.map === s.map) === i);
    const wanted = fresh.filter((s) => names.has(s.map)), others = me?.steam ? fresh.filter((s) => !names.has(s.map) && tiers.includes(s.tier)) : [];
    let todo = [];
    if (others.length) {
      const list = (await this.ask(`/api/surf?ksf=${me.steam}&now=1`).catch(() => null))?.maps?.list;
      // (without knowing what's finished, nothing is said about it: asked again in five minutes)
      const done = list && new Set(list.map((m) => m.map));
      if (done) todo = each(others.filter((s) => !done.has(s.map)));
      if (done) for (const s of others) if (!done.has(s.map)) told[`${s.address} ${s.map}`] = this.now();
    }
    // (a lot at once, which it is when the app has just started, are one)
    if (todo.length > AT_ONCE) {
      this.tell({ kind: "servers", title: `${todo.length} maps you haven't finished are on ksf's servers`, body: `${todo.slice(0, 4).map((s) => `${s.map} (t${s.tier})`).join(", ")}${todo.length > 4 ? ` and ${todo.length - 4} more` : ""}`, open: "/surf/ksf-maps" });
      todo = [];
    }
    for (const s of wanted) told[`${s.address} ${s.map}`] = this.now();
    for (const s of [...each(wanted), ...todo]) {
      const left = s.left == null ? null : `about ${Math.max(1, Math.round(s.left / 60))} min left`;
      this.tell({
        kind: "servers", title: `${s.map} is on ksf ${s.name}`, join: s.address, open: `/surf?ksf-map=${encodeURIComponent(s.map)}`,
        body: `${listed.has(s.map) ? `it's on “${listed.get(s.map)}”` : names.has(s.map) ? "it's on your list" : "you haven't finished it"} · t${s.tier}, ${s.kind}\n${[s.players != null && `${s.players} player${s.players === 1 ? "" : "s"}`, left].filter(Boolean).join(" · ")}`,
      });
    }
    if (JSON.stringify(told) !== JSON.stringify(this.#told("servers"))) this.#tell("servers", told);
  }
}
const g = (r) => (r.game === "ksf" ? "ksf" : "momentum");
