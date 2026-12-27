// Since last time (/surf?since): what happened while I was away. Places I lost, new pbs of the players I follow, new maps,
// and the goals I'm closest to. My places are written down on every visit, to be compared with on the next.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { arrival, pointsIn } from "./pace.js";
import { goalCount, goalKey, goalText, placeOf } from "./alerts.js";
import { GAMES } from "./following.js";

const AWAY = 4 * 3600000; // a longer break than this makes it another visit
const MINUTE = 60000, SHOWN = 12;
const LATE = Symbol("late"), LIMIT = 15000; // how long the page waits for my places on a game

// how good a place is: 1 the record, 2 the top 10, then the groups, 9 for none of them
const level = (p) => (p.rank === 1 ? 1 : p.rank != null && p.rank <= 10 ? 2 : /^g[1-6]$/.test(p.group || "") ? 2 + Number(p.group[1]) : 9);
export const placeText = (p) => (p.rank === 1 ? "wr" : p.rank != null && p.rank <= 10 ? `#${p.rank}` : p.group || (p.rank ? `#${p.rank.toLocaleString("en-US")}` : "no group"));
// was, now: { map: { time, rank, group } } → { lost: [{ map, before, now }], the best ones first, maps, places: how often I was
// passed in all }. A map with another time isn't in it: that's a pb of mine, not somebody passing me
export function lostPlaces(was, now) {
  const lost = [];
  let maps = 0, places = 0;
  for (const [map, b] of Object.entries(was || {})) {
    const n = now?.[map];
    if (!n || n.time !== b.time) continue;
    if (b.rank != null && n.rank != null && n.rank > b.rank) (maps++, (places += n.rank - b.rank));
    if (level(n) > level(b) || (level(b) === 2 && n.rank > b.rank)) lost.push({ map, before: placeText(b), now: placeText(n), level: level(b), rank: b.rank ?? Infinity });
  }
  return { lost: lost.sort((a, b) => a.level - b.level || a.rank - b.rank).map(({ level: _l, rank: _r, ...l }) => l), maps, places };
}

export class Since {
  // file: where my places are kept · ask(path): an answer of /api/surf's · following, alerts: src/following.js, src/alerts.js
  constructor({ file, settings, ask, following, alerts, now = Date.now, limit = LIMIT }) {
    Object.assign(this, { file, settings, ask, following, alerts, now, limit, base: null, latest: null });
    try {
      const { base, latest } = JSON.parse(readFileSync(file, "utf8"));
      Object.assign(this, { base: base || null, latest: latest || null });
    } catch {}
  }
  #save() {
    try {
      mkdirSync(dirname(this.file), { recursive: true });
      writeFileSync(`${this.file}.part`, JSON.stringify({ base: this.base, latest: this.latest }));
      renameSync(`${this.file}.part`, this.file);
    } catch (err) {
      console.error("couldn't keep my places:", err.message);
    }
  }
  // somebody is at the window. → true: it's another visit than the last
  here() {
    const v = this.settings.get("visit"), t = this.now();
    if (v && t - v.last < MINUTE && t >= v.last) return false;
    const another = !!v && t - v.last > AWAY;
    this.settings.set({ visit: { since: another ? v.last : v?.since ?? null, last: t } });
    if (another) {
      this.base = this.latest;
      this.#save();
    }
    return another;
  }
  get at() {
    return this.settings.get("visit")?.since ?? null;
  }

  // what: which part of the page → what's in it
  async view(what) {
    if (what === "places") return this.places();
    if (what === "maps") return this.maps();
    if (what === "goals") return this.goals();
    return { at: this.at, ...this.people() };
  }
  async places() {
    const me = this.settings.get("me");
    if (!me) return { games: [], from: null };
    // (one that takes long doesn't hold up the other: it's still being looked up, and it's there when the page asks again)
    const soon = (path) => {
      let timer;
      return Promise.race([this.ask(path).catch(() => null), new Promise((ok) => (timer = setTimeout(ok, this.limit, LATE)))]).finally(() => clearTimeout(timer));
    };
    const got = await Promise.all([soon("/api/surf?all=1"), me.steam ? soon("/api/surf?ksf-records=") : null]), late = got.includes(LATE), [all, ksf] = got.map((x) => (x === LATE ? null : x));
    if (this.settings.get("me")?.id !== me.id) return { games: [], from: null };
    const rows = (list, as) => (Array.isArray(list) && list.length ? Object.fromEntries(list.filter((r) => r.map && r.time).map((r) => [r.map, as(r)])) : null);
    const found = {
      momentum: rows(all?.momentum?.maps, (r) => ({ time: r.time, rank: r.rank ?? null, group: r.group || null })),
      ksf: rows(ksf?.maps, (r) => {
        const rank = placeOf(r.label);
        return { time: r.time, rank: Number.isFinite(rank) ? rank : null, group: /^g\d$/.test(r.label || "") ? r.label : null };
      }),
    };
    const mine = (x) => (x?.who === me.id ? x : null), base = mine(this.base), was = mine(this.latest);
    // (a rank that isn't in yet isn't a place I lost: what it was stays)
    for (const [map, p] of Object.entries(found.momentum || {})) {
      if (p.rank != null || p.group) continue;
      const before = was?.momentum?.[map];
      if (before?.time === p.time) found.momentum[map] = before;
      else delete found.momentum[map];
    }
    if (found.momentum && !Object.keys(found.momentum).length) found.momentum = null;
    if (found.momentum || found.ksf) {
      // (a half that couldn't be read keeps what it had)
      this.latest = { who: me.id, at: this.now(), momentum: found.momentum || was?.momentum || null, ksf: found.ksf || was?.ksf || null };
      this.#save();
    }
    const games = GAMES.filter((g) => base?.[g] && found[g]).map((game) => {
      const { lost, ...n } = lostPlaces(base[game], found[game]);
      return { game, ...n, lost: lost.slice(0, SHOWN), more: Math.max(0, lost.length - SHOWN) };
    });
    return { games, from: base?.at ?? null, late, failed: !found.momentum && !found.ksf };
  }
  people() {
    this.following.refresh();
    const since = this.at, rows = since == null ? [] : this.following.people.flatMap((p) => GAMES.flatMap((game) => this.following.rows(p, game).filter((r) => r.date > since).map((r) => ({ name: p.name, avatar: p.avatar, game, map: r.map, time: r.time, date: r.date, rank: r.rank ?? null, group: r.group ?? null, diff: r.vs?.diff ?? null }))));
    rows.sort((a, b) => (b.diff > 0) - (a.diff > 0) || b.date - a.date);
    return { pbs: rows.slice(0, SHOWN), more: Math.max(0, rows.length - SHOWN), beaten: rows.filter((r) => r.diff > 0).length, follows: this.following.people.length, checking: !!this.following.busy };
  }
  async maps() {
    await this.alerts.lookForMaps().catch((err) => console.error("couldn't look for new maps:", err.message));
    return { maps: this.at == null ? [] : (this.settings.get("told")?.maps?.news || []).filter((m) => m.at > this.at) };
  }
  // the ones that aren't done, by how much is missing
  async goals() {
    const me = this.settings.get("me"), { who, list = [], sys } = this.settings.get("goals") || {};
    if (!me || who !== me.id || !list.length) return { goals: [], any: false };
    const keys = [...new Set(list.filter((g) => g.map).map(goalKey))].sort();
    const [there, mine] = await Promise.all([keys.length ? this.ask(`/api/surf?goals=${encodeURIComponent(keys.join(","))}`).catch(() => null) : null, list.some((g) => !g.map) ? this.ask("/api/surf").catch(() => null) : null]);
    const goals = [];
    for (const g of list) {
      const text = goalText(g);
      if (g.map) {
        const a = there?.goals?.[goalKey(g)], to = g.kind === "time" ? g.secs : a?.target?.secs;
        if (!a || a.error || a.missing || a.done || (g.kind === "time" && a.pb?.secs <= g.secs)) continue;
        const gap = a.pb && to != null ? Math.max(0.001, a.pb.secs - to) : null;
        goals.push({ map: g.map, text, gap, left: gap == null ? (a.pb ? null : "not finished yet") : `${gap.toFixed(3)} s to go`, share: gap == null ? Infinity : gap / a.pb.secs });
      } else {
        const n = goalCount(g, mine, sys), p = g.kind === "points" ? pointsIn(mine, sys) : null, soon = p && arrival(p.history, p.total, g.value, this.now());
        if (n != null && n < g.value) goals.push({ map: null, text, gap: null, left: `${(g.value - n).toLocaleString("en-US")} to go${soon ? `. ${soon}` : ""}`, share: (g.value - n) / g.value });
      }
    }
    return { goals: goals.sort((a, b) => a.share - b.share).slice(0, 5).map(({ share, ...g }) => g), any: true };
  }
}
