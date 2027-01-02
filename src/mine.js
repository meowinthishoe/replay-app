// What the app's own pages about my runs ask for: get faster, the map diary, my year, and the second screen. Everything
// comes from the replays in the game's folder and what's kept in the settings; the page adds what Momentum and ksf know.
import { toKsf, toMomentum } from "../site/public/port/map-names.js";
import { best, bests } from "./best.js";
import { gameNow } from "./ksf-now.js";
import { same } from "./library.js";
import { GHOSTS } from "./practice.js";
import { isTonight, session } from "./session.js";
import { startSpeeds } from "./speed.js";
import { warmUp } from "./warmup.js";

const MAP = /^[\w.-]{1,64}$/, NOTE = 4000, NOTES = 1000, TAGS = 10;
const MINUTE = 60000, GROUPS_AGAIN = 30 * MINUTE;
const AT_ONCE = 10, RECAP_AGAIN = 5 * 60000; // when the record or my pb couldn't be read for the last run's
const RECAP_WAIT = 1500; // the second screen shows the run without them when they take longer
const thin = ({ id, map, time, date, track }) => ({ id, map, time, date, track });

export class Mine {
  // recapOf(id): a run's recap (src/main.js) · history(): every run of mine on Momentum (src/history.js)
  // ksf: src/ksf-now.js · join({ base, pieces }): the files of my best stages → one replay (src/join.js), { hash, time }
  // ahead({ map, key, under, which }): somebody to chase (src/ahead.js) · moments: src/moments.js
  // worth([{ map, secs, pb }]): the place each of these times would get · recordStarts(maps): how fast their records started
  // groups(game, map): the times of the record, the top 10 and the groups there
  constructor({ settings, library, practice, study, recapOf, history, ksf = null, join = null, ahead = null, moments = null, worth = null, recordStarts = null, groups = null, now = Date.now }) {
    Object.assign(this, { settings, library, practice, study, recapOf, history, ksf, join, ahead, moments, worth, recordStarts, groups, now, recap: null, played: null, reached: new Map() });
  }
  // the runs in the folder, and the ones only Momentum knows. → { runs: [{ map, time, date, track, id? }], all: with Momentum's }
  async #everything(only = null) {
    const here = this.#runs.map(thin).filter((r) => !only || r.map === only), theirs = this.settings.get("me") ? await this.history().catch(() => null) : null;
    const at = Map.groupBy(here, (r) => `${r.map} ${r.track}`);
    const more = (theirs || []).filter((r) => (!only || r.map === only) && !at.get(`${r.map} ${r.track}`)?.some((x) => same(x, r)));
    return { runs: [...here, ...more].sort((a, b) => b.date - a.date), all: !!theirs };
  }
  get #runs() {
    return this.library.runs.filter((r) => r.mine && !r.style);
  }
  // (the page asks every few seconds while runs are looked at: worked out again when the list of runs is another one)
  #everyMap() {
    const { runs } = this.library;
    if (this.worked?.runs !== runs) this.worked = { runs, bests: bests(runs).map(({ rows, worst, ...b }) => ({ ...b, worst: worst == null ? null : { label: rows[worst].label, lost: rows[worst].lost } })), starts: startSpeeds(runs) };
    return { bests: this.worked.bests, starts: this.worked.starts };
  }
  best(map) {
    return best(this.#runs.filter((r) => r.map === map));
  }

  // ── get faster ── what to do, if anything → what to show
  // add: { recap: a run's id, i: which row } or { map, i } (of its best possible time) · remove: an id · map: its stages
  // ghost: { id, which }: who to race in that part · join: a map, my best stages there as one replay
  // worth: maps, what my best possible times there would get · starts: maps, how their records started (AT_ONCE at a time)
  async faster({ add, remove, map, ghost, join, worth, starts } = {}) {
    const some = (list) => (Array.isArray(list) ? list : []).filter((m) => MAP.test(m)).slice(0, AT_ONCE);
    if (starts) return this.recordStarts(some(starts));
    if (worth) return this.worth(some(worth).map((m) => this.best(m)).filter((b) => b?.total != null).map((b) => ({ map: b.map, secs: b.total, pb: b.pb.time })));
    let said = null;
    if (add) said = await this.#add(add);
    if (typeof remove === "string") this.practice.remove(remove);
    if (ghost) return this.#ghost(ghost);
    if (join) return this.#joined(String(join));
    if (map) return { best: MAP.test(map) ? this.best(map) : null };
    if (add) return said;
    this.study.go().catch((err) => console.error("couldn't look at the runs:", err.message));
    return { practice: this.practice.view(), ...this.#everyMap(), study: this.study.view(), runs: this.#runs.length };
  }
  async #add({ recap, map, i }) {
    let id = String(recap || ""), key = null;
    if (map) {
      const b = MAP.test(map) ? this.best(map) : null;
      [id, key] = [b?.pb.id, b?.rows[i]?.key];
    }
    const run = this.library.find(id);
    if (!run) return { error: "that replay isn't in the folder any more" };
    const d = await this.recapOf(id), row = key ? d.rows.find((r) => r.key === key) : d.rows[i];
    return row ? this.practice.add(run, row, { wr: d.wr }) : { error: "that part isn't in this run" };
  }

  async #ghost({ id, which }) {
    const x = this.practice.items.find((x) => x.id === id && !x.done);
    if (!x || !GHOSTS.includes(which)) return { error: "that isn't on the list any more" };
    const g = which === "wr" ? null : await this.ahead({ map: x.map, key: x.key, under: x.goal, which });
    this.practice.setGhost(id, which, g);
    return { ghost: g };
  }
  // → { pb: the id of my fastest run there, hash, time, map }
  async #joined(map) {
    const b = MAP.test(map) ? this.best(map) : null;
    if (b?.total == null || !(b.gap > 0)) return { error: "your pb has every best part already" };
    const path = (id) => this.library.find(id).path;
    return { map: b.map, pb: b.pb.id, ...(await this.join({ base: path(b.pb.id), pieces: b.rows.map((r) => path(r.id)) })) };
  }

  // ── the map diary ──
  get notes() {
    return this.settings.get("notes") || {};
  }
  // what I think of a map: { stars, tags }
  thinks(map) {
    return this.settings.get("tags")?.[map] || { stars: 0, tags: [] };
  }
  #think(map, { stars, tags }) {
    const was = this.settings.get("tags") || {}, { [map]: had = { stars: 0, tags: [] }, ...rest } = was;
    const now = {
      stars: Number.isInteger(stars) && stars >= 0 && stars <= 5 ? stars : had.stars,
      tags: Array.isArray(tags) ? [...new Set(tags.map((t) => String(t).trim().toLowerCase().replace(/\s+/g, " ").slice(0, 24)).filter(Boolean))].slice(0, TAGS) : had.tags,
    };
    if (!now.stars && !now.tags.length) return this.settings.set({ tags: rest }), now;
    if (Object.keys(rest).length >= NOTES) return { error: "there's no room for more maps with tags" };
    this.settings.set({ tags: { ...rest, [map]: now } });
    return now;
  }
  async diary({ map, note, stars, tags } = {}) {
    if (map != null) {
      map = String(map).toLowerCase();
      if (!MAP.test(map)) return { error: "that isn't a map's name" };
      if (stars !== undefined || tags !== undefined) return this.#think(map, { stars, tags });
      if (typeof note === "string") {
        const { [map]: _was, ...rest } = this.notes, text = note.slice(0, NOTE);
        if (text.trim() && Object.keys(rest).length >= NOTES) return { error: "there's no room for more notes" };
        this.settings.set({ notes: text.trim() ? { ...rest, [map]: { text, at: this.now() } } : rest });
        return { saved: true };
      }
      // (just the note: beside a replay, src/viewer.js)
      if (note === null) return { map, note: this.notes[map]?.text || "" };
      return { map, note: this.notes[map]?.text || "", ...this.thinks(map), ...(await this.#everything(map)), best: this.best(map), moments: this.moments?.on(map).sort((a, b) => b.at - a.at) || [] };
    }
    const { runs, all } = await this.#everything();
    const maps = new Map(), of = (m) => maps.get(m) || maps.set(m, { map: m, runs: 0, best: null, last: 0, note: "", stars: 0, tags: [] }).get(m);
    for (const r of runs) {
      if (!r.map) continue;
      const m = of(r.map);
      m.runs++;
      m.last = Math.max(m.last, r.date || 0);
      if (r.track === "main") m.best = Math.min(m.best ?? Infinity, r.time);
    }
    for (const [map, { text, at }] of Object.entries(this.notes)) Object.assign(of(map), { note: text, last: Math.max(of(map).last, at) });
    for (const [map, { stars, tags }] of Object.entries(this.settings.get("tags") || {})) Object.assign(of(map), { stars, tags });
    return { all, maps: [...maps.values()].sort((a, b) => b.last - a.last) };
  }

  // what I wrote about a map, also when that was under its other name (ksf's or Momentum's)
  #noteOn(map) {
    const names = map ? [map, toMomentum(map), toKsf(map)] : [];
    return names.map((n) => this.notes[n]?.text.trim()).find(Boolean) || null;
  }

  // ── my year ──
  async year() {
    return { name: this.settings.get("me")?.alias || "", ...(await this.#everything()) };
  }

  // something to start with (src/warmup.js). turn: another one
  warmup({ turn } = {}) {
    return warmUp(this.#runs, this.practice.items, Number.isInteger(turn) && turn > 0 ? turn : 0);
  }

  // the times to go for on the map that's played, for the second screen (src/level.js targets makes them): what's known, and
  // looked up when that's nothing or old, with nobody waiting for it → as an answer of ?groups=, or null
  #groupsOn(game, map) {
    if (!this.groups || !map) return null;
    const key = `${game} ${map}`, x = this.reached.get(key) || { d: null, at: -Infinity };
    if (this.now() - x.at > (x.d ? GROUPS_AGAIN : MINUTE)) {
      this.reached.set(key, { ...x, at: this.now() });
      if (this.reached.size > 20) this.reached.delete(this.reached.keys().next().value);
      this.groups(game, map).then((d) => !d?.error && this.reached.set(key, { d: { momentum: d.momentum, ksf: d.ksf }, at: this.now() })).catch(() => {});
    }
    return x.d;
  }

  // ── the second screen ── the last run, and what was played in this session. Or what there is of ksf, when that's
  // where I am, or what's picked in the settings
  // (asked for every few seconds: worked out again when there's another run)
  async screen() {
    const picked = this.settings.get("screenGame"), now = this.now(), k = picked === "momentum" ? null : this.ksf?.view() || null;
    const list = this.settings.get("tonight"), tonight = list && now - list.at < 24 * 3600000 ? list.items : [];
    if (gameNow(picked, k, this.#runs[0]?.date, now) === "ksf") return { at: now, game: "ksf", ksf: k && { ...k, at: undefined }, note: this.#noteOn(k?.on?.map.toLowerCase()), reach: k?.on?.known ? this.#groupsOn("ksf", k.on.map) : null, last: null, session: null, tonight, practice: [] };
    const runs = this.#runs, last = runs[0] || null, key = `${last?.id} ${last?.date} ${runs.length}`;
    if (this.played?.key !== key) {
      const s = session(runs.map(thin), [], now);
      // (a new best: faster than every run there was before it, and not the first on that map)
      this.played = { key, s, better: s ? runs.filter((r) => r.date >= s.from && (this.library.before(r)?.time ?? 0) > r.time) : [] };
    }
    const { s, better } = this.played, on = isTonight(s, now);
    if (last && on && (this.recap?.key !== key || (!this.recap.asked && this.recap.d?.vsWr == null && !this.recap.d?.isWr && now - this.recap.at > RECAP_AGAIN))) {
      const mine = (this.recap = { key, at: now, d: this.recap?.key === key ? this.recap.d : null });
      mine.asked = this.recapOf(last.id).catch(() => null).then((got) => Object.assign(mine, { d: got || mine.d, asked: null }));
      // (Momentum can take a minute when it's been asked a lot: what it says is there the next time then)
      mine.soon = Promise.race([mine.asked, new Promise((r) => setTimeout(r, RECAP_WAIT))]);
    }
    await this.recap?.soon;
    const d = this.recap?.key === key ? this.recap.d : null;
    return {
      at: now, game: "momentum", note: last && on ? this.#noteOn(last.map) : null, reach: last && on && last.track === "main" ? this.#groupsOn("momentum", last.map) : null,
      last: !last || !on ? null : {
        ...thin(last), vsPb: d?.vsPb ?? null, vsWr: d?.vsWr ?? null, pb: d ? last.time - Math.max(0, d.vsPb || 0) : null, isPb: !!(d?.pb && d.isPb), isWr: !!d?.isWr, worst: d?.worst ? { label: d.rows[d.worst.i].label, ...d.worst } : null,
        rows: (d?.rows || []).map(({ label, secs, pb, wr }) => ({ label, secs, pb, wr })), best: last.track === "main" ? this.best(last.map)?.total ?? null : null,
      },
      session: on ? { runs: s.runs, maps: s.maps.length, from: s.from, bests: better.slice(0, 5).map(thin), bestsN: better.length } : null,
      tonight,
      practice: this.practice.items.filter((x) => !x.done).slice(0, 5).map(({ map, label, goal }) => ({ map, label, goal })),
    };
  }
}
