// The replay files in Momentum Mod's own folder: which map, time and day each one is (read from the start of the file,
// kept so it's quick the next time), and a word when the game has just written a new one of mine.
import { createHash } from "node:crypto";
import { readFileSync, watch } from "node:fs";
import { open, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, sep } from "node:path";
import { parseReplay } from "../site/public/surf-mtv.js";

const START = 65536, MOST = 4 * 1024 * 1024; // bytes: the header and checkpoints fit in the first nearly always
const DEEP = 4, FILES = 20000;
const SETTLE = 1500, LOOK = 60000; // ms: a file being written is left alone; and how often to look when nothing says so
const NEW = 15 * 60000; // a run counts as just done for this long
const SURF = 1;

export const trackOf = (run) => (run.trackType === 1 ? `s${run.trackNum || 1}` : run.trackType === 2 ? `b${run.trackNum || 1}` : "main");
export const idOf = (path) => createHash("sha1").update(path).digest("hex").slice(0, 16);

// a file → what's on it, or null: not a replay (or not all there yet). One that can't be read at all right now is an error
export async function readRun(path) {
  const file = await open(path, "r");
  try {
    const size = (await file.stat()).size, read = async (n) => {
      const buf = Buffer.alloc(Math.min(n, size));
      return buf.subarray(0, (await file.read(buf, 0, buf.length, 0)).bytesRead);
    };
    let buf = await read(START);
    if (buf.length < 200 || buf.toString("latin1", 0, 4) !== "MMTV") return null;
    const at = buf.readInt32LE(4) >= 2 ? 195 : 194, need = at + 4 + buf.readInt32LE(at);
    if (need > MOST) return null;
    if (need > buf.length) buf = await read(need);
    const run = parseReplay(buf);
    if (!run.map || !(run.time > 0)) return null;
    return {
      map: run.map.toLowerCase(), player: run.player, steam: String(buf.readBigUInt64LE(127)), time: run.time, date: run.date, track: trackOf(run), mode: run.gamemode, style: run.style,
      stages: run.stages, points: run.points.map(({ stage, cp, label, time, speed }) => ({ stage, cp, label, time, speed })),
    };
  } catch (err) {
    if (err.syscall) throw err;
    return null;
  } finally {
    await file.close();
  }
}

export class Library {
  // file: where what was read is kept · folder(): the game's replays folder, or null · me(): my Steam ID, or null
  // own: the app's folder with the ones downloaded from Momentum (src/grab.js), read along with the game's
  // downloaded(path): it's one of those, in the game's folder
  // changed(): the list is different · ran(run): I just finished a run, and the game saved it
  constructor({ file, folder, me, own = null, downloaded = () => false, changed = () => {}, ran = () => {}, now = Date.now }) {
    Object.assign(this, { file, folder, me, own, downloaded, changed, ran, now });
    this.known = new Map(); // path → { size, at, run }
    this.said = new Set(); // runs told about (the game can write the same one twice)
    this.first = true; // what's there at the start isn't new
    this.watching = new Map();
    this.list = null; // what `runs` made last, until something in `known` changes
    try {
      // (what wasn't a replay is looked at once more with every start: up to 1.23.0 one that couldn't be read then was kept as that)
      this.known = new Map(JSON.parse(readFileSync(file, "utf8")).filter(([, k]) => k.run));
    } catch {}
  }
  // (newer versions of the game keep them in "momtv", older ones in "replays": both are looked at)
  async folders() {
    const at = await this.folder(), there = [];
    const all = !at ? [] : /^(?:replays|momtv)$/i.test(basename(at)) ? [at, ...["replays", "momtv"].map((n) => join(dirname(at), n))] : [at];
    for (const path of new Set([...all, ...(this.own ? [this.own] : [])])) if ((await stat(path).catch(() => null))?.isDirectory()) there.push(path);
    return there;
  }
  async #files(dir, deep = DEEP, out = []) {
    for (const e of await readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (out.length >= FILES) break;
      const path = join(dir, e.name);
      if (e.isDirectory() && deep > 0) await this.#files(path, deep - 1, out);
      else if (e.isFile() && /\.mtv$/i.test(e.name)) out.push(path);
    }
    return out;
  }
  start() {
    this.scan().catch((err) => console.error("couldn't look at the replays:", err.message));
    setInterval(() => this.scan().catch(() => {}), LOOK).unref?.();
  }
  stop() {
    for (const w of this.watching.values()) w.close();
    this.watching.clear();
  }
  soon(ms = SETTLE) {
    clearTimeout(this.timer);
    // (while it's being looked at already: once more after that, which can have missed what's new)
    this.timer = setTimeout(() => Promise.resolve(this.busy).catch(() => {}).then(() => this.scan()).catch(() => {}), ms);
    this.timer.unref?.();
  }
  #watch(dirs) {
    for (const [dir, w] of this.watching) if (!dirs.includes(dir)) (w.close(), this.watching.delete(dir));
    for (const dir of dirs) {
      if (this.watching.has(dir)) continue;
      // (a folder that can't be watched is still looked at every minute)
      try {
        const w = watch(dir, { recursive: true, persistent: false }, () => this.soon());
        w.on("error", () => (w.close(), this.watching.delete(dir)));
        this.watching.set(dir, w);
      } catch {}
    }
  }
  scan() {
    return (this.busy ??= this.#scan().finally(() => (this.busy = null)));
  }
  async #scan() {
    const dirs = await this.folders();
    this.#watch(dirs);
    const paths = (await Promise.all(dirs.map((d) => this.#files(d)))).flat(), there = new Set(paths), news = [];
    let different = false;
    for (const path of this.known.keys()) if (!there.has(path)) (this.known.delete(path), (this.list = null), (different = true));
    const next = async () => {
      for (let path; (path = paths.pop()); ) {
        const s = await stat(path).catch(() => null), had = this.known.get(path);
        // (up to 1.12.0 the speeds weren't kept: read once more)
        const old = had?.run?.points[0] && had.run.points[0].speed === undefined;
        if (!s || (had && !old && had.size === s.size && had.at === s.mtimeMs)) continue;
        if (this.now() - s.mtimeMs < SETTLE && this.now() >= s.mtimeMs) {
          this.soon();
          continue;
        }
        const run = await readRun(path).catch(() => undefined);
        // (the game or a virus scanner has it for itself: it's read the next time)
        if (run === undefined) continue;
        this.known.set(path, { size: s.size, at: s.mtimeMs, run });
        this.list = null;
        different = true;
        if (run && !had?.run && !this.first && !this.#isOwn(path)) news.push(this.#view(path, run));
      }
    };
    await Promise.all(Array.from({ length: 8 }, next));
    this.first = false;
    if (!different) return;
    this.changed();
    for (const run of news.sort((a, b) => a.date - b.date)) {
      const key = `${run.map} ${run.track} ${run.time} ${run.date}`;
      if (!run.mine || run.mode !== SURF || run.style || this.said.has(key) || Math.abs(this.now() - run.date) > NEW + run.time * 1000) continue;
      this.said.add(key);
      this.ran(run);
    }
    await this.#save();
  }
  // (megabytes with thousands of runs: last, and nothing waits for the disk)
  async #save() {
    try {
      await writeFile(`${this.file}.part`, JSON.stringify([...this.known]));
      await rename(`${this.file}.part`, this.file);
    } catch (err) {
      console.error("couldn't keep the list of replays:", err.message);
    }
  }
  // (downloaded, not saved by the game: never one I've just done)
  #isOwn(path) {
    return (!!this.own && path.startsWith(this.own + sep)) || this.downloaded(path);
  }
  // has the game saved a file of this run itself?
  saved(run) {
    return this.runs.some((r) => !r.own && r.map === run.map && r.steam === run.steam && r.style === run.style && same(r, run));
  }
  #view(path, run) {
    return { id: idOf(path), path, own: this.#isOwn(path), size: this.known.get(path)?.size || 0, file: basename(path), mine: run.steam === this.me(), ...run };
  }
  // (asked for many times over by one page, which took a second with ten thousand runs: made once)
  #all() {
    const me = this.me();
    if (this.list?.me !== me) {
      const runs = [...this.known].filter(([, k]) => k.run?.mode === SURF).map(([path, k]) => this.#view(path, k.run)).sort((a, b) => (b.date || 0) - (a.date || 0));
      // (one the game has a file of too is in the list once, as the game's. It's still found by its id)
      const theirs = Map.groupBy(runs.filter((r) => !r.own), (r) => `${r.map} ${r.track}`);
      const twice = (r) => r.own && theirs.get(`${r.map} ${r.track}`)?.some((x) => x.steam === r.steam && x.style === r.style && same(x, r));
      this.list = { me, runs: runs.filter((r) => !twice(r)), byId: new Map(runs.map((r) => [r.id, r])) };
    }
    return this.list;
  }
  // every surf run, newest first. Everybody gets the same list: not to be changed
  get runs() {
    return this.#all().runs;
  }
  find(id) {
    return this.#all().byId.get(id) || null;
  }
  // the fastest of mine from before this one, on the same map and track
  before(run) {
    return this.runs.filter((r) => r.mine && !r.style && r.id !== run.id && r.map === run.map && r.track === run.track && r.date < run.date && !same(r, run)).sort((a, b) => a.time - b.time)[0] || null;
  }
  read(id) {
    const run = this.find(id);
    return run ? readFile(run.path) : Promise.reject(new Error("that replay isn't in the folder any more"));
  }
}
// the same run, in two files (its replay can be saved again under another name)
export const same = (a, b) => Math.abs(a.time - b.time) < 5e-4 && a.map === b.map && a.track === b.track && (!a.date || !b.date || Math.abs(a.date - b.date) < 5 * 60000);
