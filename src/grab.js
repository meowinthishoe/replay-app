// Every replay of mine Momentum Mod still has, onto this computer: my pb on every map, stage and bonus (it keeps no file of
// the slower runs). They go in a folder of the app's own, which nothing clears, and src/library.js reads them like the
// game's. Straight from Momentum: never from the site, and nothing is sent anywhere.
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readdir, rename, rm, utimes, writeFile } from "node:fs/promises";
import { join } from "node:path";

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
const NONE_FOR = 3600000;
export class Betas {
  // kept: { get(), set(d) }, where the maps with nothing on them are kept: { id: when that was seen }
  constructor({ me, get, kept, now = Date.now }) {
    Object.assign(this, { me, get, kept, now, busy: new Map() });
  }
  #ask({ id, map }) {
    if (!this.busy.has(id)) {
      const ask = () => pages(this.get, `userID=${this.me}&mapID=${id}&expand=leaderboardRun`);
      this.busy.set(id, ask().catch(ask).then((runs) => runs.map((r) => ({ ...r, map }))).finally(() => this.busy.delete(id)));
    }
    return this.busy.get(id);
  }
  // all: every beta map there is, own: the ones I've finished [{ id, map }]
  // → { runs: Momentum's, each with the map's name, failed: maps that couldn't be read }
  async runs(all, own) {
    const mine = new Set(own.map((m) => m.id)), none = this.kept.get(), maps = [...own, ...all.filter((m) => !mine.has(m.id) && !(this.now() - none[m.id] < NONE_FOR))], empty = {};
    let failed = 0;
    const runs = await Promise.all(maps.map((m) => this.#ask(m).then((r) => (r.length || (empty[m.id] = this.now()), r), () => (failed++, []))));
    // (read again: somebody else's can have been kept meanwhile)
    if (Object.keys(empty).length) this.kept.set({ ...this.kept.get(), ...empty });
    return { runs: runs.flat(), failed };
  }
}
// my pbs with a replay → { runs: [{ hash, date }], unread: beta maps that couldn't be read }. get(url): Momentum's answer
// (src/worker.js) · betas(): the runs on beta maps, as above. Given, it's those, else all the others
export async function listed({ me, get, betas = null }) {
  const out = new Map(), { runs, failed } = betas ? await betas() : { runs: await pages(get, `userID=${me}&isPB=true&expand=leaderboardRun`), failed: 0 };
  for (const { leaderboardRun: r, createdAt } of runs) if (HASH.test(r?.replayHash || "")) out.set(r.replayHash, { hash: r.replayHash, date: Date.parse(createdAt) || null });
  return { runs: [...out.values()], unread: failed };
}

export class Grab {
  // dir: where they go · list("maps" or "betas"): my pbs there, as above · fetch: the one that goes out · done(): there are new files
  constructor({ dir, list, fetch, done = () => {}, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
    Object.assign(this, { dir, list, fetch, done, wait, busy: null, stopped: false, state: null });
  }
  async #have() {
    return new Set((await readdir(this.dir).catch(() => [])).filter((f) => /^[0-9a-f]{40}\.mtv$/.test(f)).map((f) => f.slice(0, 40)));
  }
  // → { busy, have: files in the folder, all, got, there: had already, gone: Momentum has no file, failed, unread, looking: the maps it's asking about,
  //   stopped, error }
  async view() {
    return { busy: !!this.busy, have: (await this.#have()).size, ...this.state };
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
    // (left when the app was closed in the middle of one)
    for (const f of await readdir(this.dir)) if (/\.part$/.test(f)) await rm(join(this.dir, f), { force: true }).catch(() => {});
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
        else await this.#save(r, file).then(() => s.got++, (err) => (full = err));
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
  async #save({ hash, date }, buf) {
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
  }
}
