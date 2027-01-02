// Every replay of mine Momentum Mod still has, onto this computer: my pb on every map, stage and bonus (it keeps no file of
// the slower runs). They go in the game's replays folder, or without the game in one of the app's own, which nothing clears,
// and src/library.js reads them like the game's. Straight from Momentum: never from the site, and nothing is sent anywhere.
import { createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { appendFile, copyFile, mkdir, readdir, rename, rm, stat, utimes, writeFile } from "node:fs/promises";
import { basename, join, sep } from "node:path";
import { readRun } from "./library.js";

const RUNS = "https://api.momentum-mod.org/v1/runs", CDN = "https://cdn.momentum-mod.org/runs/", PAGE = 100, PAGES = 100;
const HASH = /^[0-9a-f]{40}$/, AT_ONCE = 4, TRIES = 3, SURF = 1;

// every page of a list of runs
async function pages(get, query) {
  const out = [];
  for (let i = 0; i < PAGES; i++) {
    const d = await get(`${RUNS}?${query}&gamemode=${SURF}&take=${PAGE}&skip=${i * PAGE}`);
    if (!Array.isArray(d.data)) throw new Error("momentum mod gave no runs");
    out.push(...d.data);
    if (d.data.length < PAGE) break;
  }
  return out;
}
// my runs on beta maps: Momentum leaves those out of the list of all my runs, and only has them when it's asked about one
// map. That's nearly a minute's worth of questions, so two that want them at once share the answers, and maps I have
// nothing on are left alone for an hour. (One I've just finished is in my ranks: those are always asked about.)
const NONE_FOR = 3600000, PAUSES = [0, 5000]; // PAUSES: ms before one that couldn't be read is asked about again
export class Betas {
  // kept: { get(), set(d) }, where the maps with nothing on them are kept: { id: when that was seen }
  constructor({ me, get, kept, now = Date.now, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    Object.assign(this, { me, get, kept, now, wait, busy: new Map() });
  }
  #ask({ id, map }) {
    if (!this.busy.has(id)) {
      const ask = async (i = 0) => {
        try {
          return await pages(this.get, `userID=${this.me}&mapID=${id}&expand=leaderboardRun`);
        } catch (err) {
          // (hidden or gone since: it can't be read later either)
          if (err.status === 403 || err.status === 404) return [];
          if (i >= PAUSES.length) throw err;
          await this.wait(PAUSES[i]);
          return ask(i + 1);
        }
      };
      this.busy.set(id, ask().then((runs) => runs.map((r) => ({ ...r, map }))).finally(() => this.busy.delete(id)));
    }
    return this.busy.get(id);
  }
  // all: every beta map there is, own: the ones I've finished [{ id, map }]
  // → { runs: Momentum's, each with the map's name, failed: maps that couldn't be read, why: the first of those, asked: the ids of the ones it asked about }
  async runs(all, own) {
    const mine = new Set(own.map((m) => m.id)), none = this.kept.get(), maps = [...own, ...all.filter((m) => !mine.has(m.id) && !(this.now() - none[m.id] < NONE_FOR))], empty = {};
    let failed = 0, why = null;
    const runs = await Promise.all(maps.map((m) => this.#ask(m).then((r) => (r.length || (empty[m.id] = this.now()), r), (err) => (failed++, (why ??= err.status ? err.message : "no answer from momentum mod"), []))));
    // (read again: somebody else's can have been kept meanwhile)
    if (Object.keys(empty).length) this.kept.set({ ...this.kept.get(), ...empty });
    return { runs: runs.flat(), failed, why, asked: new Set(maps.map((m) => m.id)) };
  }
}
// my pbs with a replay → { runs: [{ hash, date }], unread: beta maps that couldn't be read }. get(url): Momentum's answer
// (src/worker.js) · betas(): the runs on beta maps, as above. Given, it's those, else all the others
export async function listed({ me, get, betas = null }) {
  const out = new Map(), { runs, failed } = betas ? await betas() : { runs: await pages(get, `userID=${me}&isPB=true&expand=leaderboardRun`), failed: 0 };
  for (const { leaderboardRun: r, createdAt } of runs) if (HASH.test(r?.replayHash || "")) out.set(r.replayHash, { hash: r.replayHash, date: Date.parse(createdAt) || null });
  return { runs: [...out.values()], unread: failed };
}

const NAME = /^[0-9a-f]{40}\.mtv$/, PART = /^[0-9a-f]{40}\.mtv\.[0-9a-f]{8}\.part$/;
export class Grab {
  // dir: the app's own folder for them · game(): the game's replays folder, or null. They go there, so they can be played in
  // the game too. Without it, or when it can't be written to, they stay in the app's, and go over the next time
  // saved(run): the game has a file of that run itself (then ours stays out of its list) · ready(): once saved() knows
  // list("maps" or "betas"): my pbs there, as above · fetch: the one that goes out · done(): there are new files
  constructor({ dir, game = async () => null, saved = () => false, ready = async () => {}, list, fetch, done = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    Object.assign(this, { dir, game, saved, ready, list, fetch, done, wait, busy: null, stopped: false, state: null });
    // the ones put in the game's folder, a line each: they aren't runs the game has just saved
    this.log = join(dir, "in the game.txt");
    this.put = new Set();
    try {
      this.put = new Set(readFileSync(this.log, "utf8").split("\n").filter(Boolean));
    } catch {}
  }
  // is this file one of these? (src/library.js)
  has(path) {
    return path.startsWith(this.dir + sep) || this.put.has(basename(path));
  }
  async #in(dir) {
    return dir ? (await readdir(dir).catch(() => [])).filter((f) => NAME.test(f)) : [];
  }
  // (one saved for the game from a replay's page is there too: no need to get it again)
  async #have() {
    return new Set([...(await this.#in(this.dir)), ...(await this.#in(await this.game()))].map((f) => f.slice(0, 40)));
  }
  // where to look for them
  async folder() {
    const game = await this.game();
    return game && (await this.#in(game)).some((f) => this.put.has(f)) ? game : this.dir;
  }
  // → { busy, have: how many are here, inGame: of those, in the game's folder, all, got, there: had already, gone: Momentum has no file, failed, unread, looking: the maps it's asking about,
  //   apart: the game's folder couldn't be written to, stopped, error }
  async view() {
    const inGame = (await this.#in(await this.game())).filter((f) => this.put.has(f));
    return { busy: !!this.busy, have: new Set([...(await this.#in(this.dir)), ...inGame]).size, inGame: inGame.length, ...this.state };
  }
  start() {
    this.stopped = false;
    this.busy ??= this.#go().catch((err) => (this.state = { ...this.state, looking: null, error: String(err.message || err) })).finally(() => (this.busy = null));
    return this.busy;
  }
  // (what it's asking Momentum isn't waited for)
  stop() {
    this.stopped = true;
    this.halt?.();
  }
  async #go() {
    const s = (this.state = { all: null, got: 0, there: 0, gone: 0, failed: 0, unread: 0, looking: null }), seen = new Set();
    await mkdir(this.dir, { recursive: true });
    const game = await this.game();
    // (only the folder itself: a game that's gone isn't put back)
    if (game) await mkdir(game).catch(() => {});
    // (left when the app was closed in the middle of one)
    for (const at of [this.dir, game]) if (at) for (const f of await readdir(at).catch(() => [])) if (at === this.dir ? /\.part$/.test(f) : PART.test(f)) await rm(join(at, f), { force: true }).catch(() => {});
    await this.ready();
    // (from before the game was here)
    const early = await this.#in(this.dir);
    for (const f of early) if (!this.stopped) await this.#over(f, s);
    if (early.length && (await this.#in(this.dir)).length < early.length) this.done();
    // (the beta maps take a lot of questions: the others don't wait for them)
    for (const part of ["maps", "betas"]) {
      if (this.stopped) break;
      s.looking = part;
      const got = await Promise.race([this.list(part), new Promise((r) => (this.halt = r))]);
      if (!got) break;
      const { runs, unread } = got, have = await this.#have(), fresh = runs.filter((r) => !seen.has(r.hash) && seen.add(r.hash)), todo = fresh.filter((r) => !have.has(r.hash));
      Object.assign(s, { all: (s.all || 0) + fresh.length, there: s.there + fresh.length - todo.length, unread: s.unread + unread, looking: null });
      await this.#all(todo, s);
    }
    if (this.stopped) Object.assign(s, { stopped: true, looking: null });
  }
  async #all(todo, s) {
    const had = s.got;
    let full = null; // the disk is full, or can't be written to: the others won't go either
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let r; !this.stopped && !full && (r = todo.shift()); ) {
        const file = await this.#download(r.hash);
        if (file === null) s.gone++;
        else if (!file) s.failed += this.stopped ? 0 : 1;
        else await this.#save(r, file, s).then(() => s.got++, (err) => (full = err));
      }
    }));
    if (s.got > had) this.done();
    if (full) throw new Error(`they couldn't be saved: ${full.message}`);
  }
  // → the file, null: Momentum doesn't have it, undefined: it couldn't be had now
  async #download(hash) {
    for (let i = 0; i < TRIES && !this.stopped; i++) {
      if (i) await this.wait(1000 * 2 ** i);
      try {
        const res = await this.fetch(CDN + hash, { signal: AbortSignal.timeout(60000) });
        if (res.status === 404 || res.status === 410) return null;
        if (!res.ok) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        // (its name is what's in it: half a file isn't kept)
        if (createHash("sha1").update(buf).digest("hex") === hash) return buf;
      } catch {}
    }
  }
  async #save({ hash, date }, buf, s) {
    const file = join(this.dir, `${hash}.mtv`), part = `${file}.${randomBytes(4).toString("hex")}.part`;
    try {
      await writeFile(part, buf);
      // (as old as the run: it isn't one that's still being written)
      if (date) await utimes(part, new Date(date), new Date(date));
      await rename(part, file);
    } catch (err) {
      await rm(part, { force: true }).catch(() => {});
      throw err;
    }
    await this.#over(`${hash}.mtv`, s);
  }
  // from the app's folder to the game's, which can be on another disk. It stays where it is if that can't be done
  async #over(name, s) {
    const game = await this.game(), file = join(this.dir, name);
    if (!game || s.apart) return;
    const run = await readRun(file).catch(() => null);
    if (!run || this.saved(run)) return;
    const part = join(game, `${name}.${randomBytes(4).toString("hex")}.part`);
    try {
      const { mtime } = await stat(file);
      await copyFile(file, part);
      await utimes(part, mtime, mtime);
      if (!this.put.has(name)) {
        await appendFile(this.log, `${name}\n`);
        this.put.add(name);
      }
      await rename(part, join(game, name));
      await rm(file, { force: true });
    } catch (err) {
      console.error("couldn't put a replay in the game's folder:", err.message);
      s.apart = true;
      await rm(part, { force: true }).catch(() => {});
    }
  }
}
