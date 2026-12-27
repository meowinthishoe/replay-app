// My Momentum Mod stats from before 1.0: its leaderboards are wiped before then, so what they say about me can be kept in a
// file on this computer (/surf?before-1.0): points, every pb with its place, and every run. One that's there can be brought
// up to date, which only ever adds to it: what Momentum has taken away since stays in.
import { mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { trackOf } from "./library.js";
import { secsOf } from "./session.js";
import { wiped } from "./versus.js";

const TYPE = "surf-before-1.0", VERSION = 1, MOST = 50e6, NAME = /^momentum stats \d{4}-\d\d-\d\d(?: \d{1,3})?\.json$/;
const ms = (t) => Math.round(t * 1000) / 1000;

// what the worker read → what's kept. mine, every: Momentum's half of /api/surf and /api/surf?all=1 · runs: every run of
// mine [{ id, map, time, date, track }] · betas: the ones on beta maps, as Momentum has them · old: mine from an earlier answer, which can have more days in it
export function shot({ runs, betas = [], mine, every, old = null }) {
  for (const part of [mine, every]) if (!part || part.error) throw new Error(part?.error || "momentum mod's stats couldn't be read");
  const by = mine.points?.by || {};
  return {
    stats: mine.stats || null,
    // (ranks that aren't in yet: how many)
    pending: (mine.pending || 0) + (mine.wrPending || 0) + (mine.placesPending || 0),
    points: Object.fromEntries(Object.entries(by).map(([sys, p]) => [sys, { total: p.total, history: days(old?.points?.by?.[sys]?.history, p.history) }])),
    maps: every.maps.map((m) => ({ id: m.mapID, map: m.map, tier: m.tier, status: m.status || null, time: ms(secsOf(m.time)), rank: m.rank ?? null, total: m.total ?? null, group: m.group ?? null, wrDiff: m.wrDiff == null ? null : ms(secsOf(m.wrDiff)), date: m.date ?? null, points: m.pointsBy || null })),
    runs: [...new Map([...runs.map((r) => [r.id, r.map, r.track, r.time, r.date]), ...betas.filter((r) => !r.style).map((r) => [r.id, r.map, trackOf(r), Math.round(r.time * 1e5) / 1e5, Date.parse(r.createdAt)])].map((r) => [r[0], r])).values()].sort((a, b) => b[4] - a[4]),
  };
}
const days = (...lists) => [...new Map(lists.flatMap((l) => l || [])).entries()].sort(([a], [b]) => (a < b ? -1 : 1));

// a backup and what's there now, together: the faster time on every map, every run in either
export function merged(was, now) {
  const maps = new Map(was.maps.map((m) => [m.id, m]));
  for (const m of now.maps) {
    const had = maps.get(m.id);
    // (the same time, and its place isn't known right now: the one from before)
    if (!had || m.time < had.time - 5e-4 || (Math.abs(m.time - had.time) < 5e-4 && (m.rank != null || had.rank == null))) maps.set(m.id, m);
  }
  const worse = now.pending > 0 && !(was.pending > 0); // (its points are of the maps that are in so far)
  const points = { ...was.points };
  for (const [sys, p] of Object.entries(now.points)) points[sys] = { total: worse && was.points[sys] ? was.points[sys].total : p.total, history: days(was.points[sys]?.history, worse ? [] : p.history) };
  return {
    stats: now.stats || was.stats, pending: worse ? 0 : now.pending, points, maps: [...maps.values()],
    // (a map that's gone from Momentum's list since has no name in the new one)
    runs: [...new Map([...now.runs, ...was.runs].map((r) => [r[0], r])).values()].map((r) => r[1] ? r : was.runs.find((x) => x[0] === r[0]) || r).sort((a, b) => b[4] - a[4]),
  };
}

export const LIMIT = 100; // backups there can be. (none is ever deleted for a new one: that's mine to pick)
const thing = (x) => !!x && typeof x === "object" && !Array.isArray(x);
// a backup's file → what's in it
function parse(text) {
  let d = null;
  try {
    d = JSON.parse(text);
  } catch {} // (said below)
  if (d?.type === TYPE && d.version > VERSION) throw new Error("that backup is from a newer version of the app: update this one first");
  if (d?.type !== TYPE || !(d.version <= VERSION) || !thing(d.who) || !thing(d.points) || !(d.made > 0 && d.updated > 0) || ![d.maps, d.runs].every(Array.isArray) || !d.maps.every((m) => typeof m?.map === "string") || !d.runs.every(Array.isArray)) throw Object.assign(new Error("that backup's file is damaged"), { type: d?.type });
  return d;
}

const DAY = 86400000, FRESH = 5 * 60000, LOOK = 6 * 3600000, PATIENT = 2 * 3600000;
export const EVERY = { week: 7, month: 30 }; // how often one is made by itself, in days
export class Before {
  // dir: their folder · shot(quiet): what's on Momentum now, as shot() makes it (quiet: nobody waits for it) · me(): { id, alias } or null
  constructor({ dir, shot, me, now = Date.now }) {
    Object.assign(this, { dir, shot, me, now, busy: null, doing: null, seen: null, looked: -Infinity, due: null });
  }
  // my stats as they are now, like a backup that isn't kept: to compare one with (asked again after a few minutes)
  async peek() {
    const me = this.me();
    if (!me) throw new Error("say who you are first, in the settings");
    if (this.seen?.id !== me.id || this.now() - this.seen.at > FRESH) {
      const seen = { id: me.id, at: this.now(), d: this.shot() };
      this.seen = seen;
      seen.d.catch(() => this.seen === seen && (this.seen = null));
    }
    const { at, d } = this.seen;
    return { who: { id: me.id, alias: me.alias || "" }, made: at, updated: at, ...(await d) };
  }
  // one by itself, when the last one of mine is a week or a month old and I've played since → its name, or null: not now.
  // None is ever deleted for it: after the wipe the old ones are what matters
  async auto(every) {
    const me = this.me(), now = this.now(), days = EVERY[every];
    if (!days || !me || this.busy || now - this.looked < LOOK) return null;
    const last = (await this.list()).filter((x) => !x.damaged && x.who.id === me.id && x.updated <= now).sort((a, b) => b.updated - a.updated)[0];
    if (last && now - last.updated < days * DAY) return (this.due = null);
    if (this.busy) return null; // (pressed meanwhile)
    this.due ??= now;
    return this.#alone({ what: "auto", id: me.id }, async () => {
      await this.#room();
      const d = await this.shot(true);
      if (this.me()?.id !== me.id) return null;
      // (my places are still being worked out: a bit later, but not much. The wipe wouldn't wait for them)
      if (d.pending > 0 && now - this.due < PATIENT && !(last && now - last.updated > (days + 3) * DAY)) return null;
      this.looked = now;
      const had = last && new Set((await this.read(last.name)).runs.map((r) => r[0]));
      if (!d.runs.length || (had && d.runs.every((r) => had.has(r[0])))) return null;
      this.due = null;
      const name = await this.#free(), at = this.now();
      await this.#write(name, { type: TYPE, version: VERSION, who: { id: me.id, alias: me.alias || "" }, made: at, updated: at, ...d });
      return name;
    });
  }
  path(name) {
    if (!NAME.test(name)) throw new Error("there's no such backup");
    return join(this.dir, name);
  }
  async read(name) {
    const text = await readFile(this.path(name), "utf8").catch((err) => {
      throw new Error(err.code === "ENOENT" ? "that backup isn't there any more" : "that backup's file couldn't be read");
    });
    return { ...parse(text), name };
  }
  #names() {
    return readdir(this.dir).then((all) => all.filter((f) => NAME.test(f)), () => []);
  }
  async #room() {
    if ((await this.#names()).length >= LIMIT) throw new Error(`there are ${LIMIT} backups already, the most there can be: delete one first`);
  }
  // → [{ name, who, made, updated, maps, runs }], the newest first (damaged: true, when it can't be read)
  async list() {
    const all = await Promise.all((await this.#names()).map((name) => this.read(name).then((d) => ({ name, who: d.who, made: d.made, updated: d.updated, maps: d.maps.length, runs: d.runs.length }), (err) => ({ name, damaged: err.message, made: 0 }))));
    return all.sort((a, b) => b.made - a.made || (a.name < b.name ? 1 : -1));
  }
  // update: the name of the one to add what's new to, or null: a new one → its name. Pressed again while it's at it (the page
  // was left and opened again): that one. While it's at another, after it, and one that was just made by itself will do
  async make(update = null) {
    const id = this.me()?.id, { doing, busy } = this;
    if (doing && doing.id === id && doing.what === "make" && doing.update === update) return busy;
    if (doing && doing.id === id && doing.what === "auto" && !update) {
      const name = await busy.catch(() => null);
      if (name) return name;
    }
    return this.#alone({ what: "make", update, id }, () => this.#make(update));
  }
  // what it's at, until that's done → the backup's name, or null
  async wait() {
    const done = await this.busy;
    return done?.name ?? done ?? null;
  }
  // one from anywhere on this computer, put with the others → { name, there: it was with them already }
  load(file) {
    return this.#alone({ what: "load" }, () => this.#load(file));
  }
  // one at a time: the next waits for the one before
  async #alone(doing, does) {
    while (this.busy) await this.busy.catch(() => {});
    this.doing = doing;
    return (this.busy = does().finally(() => (this.busy = this.doing = null)));
  }
  async #load(file) {
    if ((await stat(file)).size > MOST) throw new Error("that isn't a backup of your stats");
    let d = null;
    try {
      d = parse(await readFile(file, "utf8"));
    } catch (err) {
      if (err.type === "surf-backup") throw new Error("that's a backup of the app's settings: put it back in the settings, under backup");
      throw "type" in err && err.type !== TYPE ? new Error("that isn't a backup of your stats") : err;
    }
    const same = (await this.list()).find((x) => !x.damaged && x.who.id === d.who.id && x.made === d.made && x.updated === d.updated);
    if (same) return { name: same.name, there: true };
    await this.#room();
    // (its own name when it has one that's free: it has the day it was made in it)
    const own = basename(file), there = await readdir(this.dir).catch(() => []), name = NAME.test(own) && !there.includes(own) ? own : await this.#free(d.made);
    await this.#write(name, d);
    return { name, there: false };
  }
  async #make(update) {
    const me = this.me();
    if (!me) throw new Error("say who you are first, in the settings");
    if (!update) await this.#room();
    const was = update ? await this.read(update) : null;
    if (was && was.who.id !== me.id) throw new Error(`that backup is ${was.who.alias || "somebody else"}'s: make a new one`);
    const now = await this.shot();
    if (this.me()?.id !== me.id) throw new Error("somebody else was picked meanwhile, try again");
    if (!now.maps.length && !now.runs.length) throw new Error("momentum mod has no runs of yours right now, so there's nothing to back up");
    if (was && wiped(was, now)) throw new Error("momentum mod has a lot less of yours than this backup, so the wipe has probably happened. this backup is left as it is: make a new one for what's there now");
    const name = update || (await this.#free()), at = this.now();
    const d = { type: TYPE, version: VERSION, who: { id: me.id, alias: me.alias || "" }, made: was?.made ?? at, updated: at, ...(was ? merged(was, now) : now) };
    await this.#write(name, d);
    return name;
  }
  async #write(name, d) {
    const file = this.path(name);
    await mkdir(this.dir, { recursive: true });
    await writeFile(`${file}.part`, JSON.stringify(d));
    await rename(`${file}.part`, file);
  }
  // a name for one that's made at this time
  async #free(at = this.now()) {
    const day = new Date(at).toLocaleDateString("en-CA"), there = new Set(await readdir(this.dir).catch(() => []));
    for (let i = 1; ; i++) {
      const name = `momentum stats ${day}${i > 1 ? ` ${i}` : ""}.json`;
      if (!there.has(name)) return name;
    }
  }
}
