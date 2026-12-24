// What's in the movement of my runs: how clean each one was (for "am I getting better?"), and what the replay analyzer
// says went wrong in the last ones against the record (for "what keeps coming back?"). A run takes about half a second,
// so they're done one at a time in a background process (src/worker.js, role "runs"), while the page is open, and kept.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

export const MOVES = 200, RUNS = 20; // the newest runs looked at for each
const AGAIN = 10 * 60000; // when the record couldn't be read
const VERSION = 1;

export class Study {
  // file: where it's kept · library: src/library.js · look({ path, wr }): src/study-run.js's answer, from the background
  // ({ moves, mistakes, again: the record's replay couldn't be had)
  // record(map): the hash of its world record's replay, or null · changed(): there's more to show
  constructor({ file, library, look, record, changed = () => {}, now = Date.now }) {
    Object.assign(this, { file, library, look, record, changed, now, busy: null, until: 0 });
    this.known = new Map(); // a run's key → { moves, mistakes, at }
    try {
      const kept = JSON.parse(readFileSync(file, "utf8"));
      if (kept.version === VERSION) this.known = new Map(kept.runs);
    } catch {}
  }
  #key(r) {
    return `${r.id} ${r.date}`;
  }
  #save() {
    try {
      const there = new Set(this.library.runs.map((r) => this.#key(r)));
      writeFileSync(`${this.file}.part`, JSON.stringify({ version: VERSION, runs: [...this.known].filter(([k]) => there.has(k)) }));
      renameSync(`${this.file}.part`, this.file);
    } catch (err) {
      console.error("couldn't keep what was seen in the runs:", err.message);
    }
  }
  #mine() {
    return this.library.runs.filter((r) => r.mine && !r.style && r.track === "main").slice(0, MOVES);
  }
  #todo() {
    return this.#mine().filter((r, i) => {
      const k = this.known.get(this.#key(r));
      return !k || ((k.again || (i < RUNS && k.mistakes === undefined)) && !(this.now() - k.at < AGAIN));
    });
  }
  // (the page asks every few seconds: a minute after the last time, it's closed, and the rest is for another time)
  go() {
    this.until = this.now() + 60000;
    return (this.busy ??= this.#work().finally(() => (this.busy = null)));
  }
  async #work() {
    const records = new Map(); // (several runs on one map: asked once)
    let done = 0;
    for (let next; this.now() < this.until && (next = this.#todo()[0]); done++) {
      const deep = this.#mine().slice(0, RUNS).some((r) => r.id === next.id);
      if (deep && !records.has(next.map)) records.set(next.map, await this.record(next.map).catch(() => undefined));
      const wr = deep ? records.get(next.map) : null;
      // (undefined: not known yet, so it's tried again. null: there's nothing to say)
      const seen = await this.look({ path: next.path, wr: wr || null }).catch(() => ({ moves: null, again: true }));
      this.known.set(this.#key(next), { moves: seen.moves, ...(seen.again ? { again: true } : deep && wr !== undefined && { mistakes: seen.mistakes ?? null }), at: this.now() });
      if (done % 10 === 9) this.#save();
      this.changed();
    }
    if (done) this.#save();
  }
  view() {
    const mine = this.#mine(), left = this.#todo().length, of = (r) => this.known.get(this.#key(r));
    return {
      left, runs: mine.length,
      moves: mine.filter((r) => of(r)?.moves).map((r) => ({ id: r.id, map: r.map, time: r.time, date: r.date, ...of(r).moves })).reverse(),
      ...usual(mine.slice(0, RUNS).filter((r) => of(r)?.mistakes).map((r) => ({ run: r, found: of(r).mistakes }))),
    };
  }
}

// [{ run, found: { kind: { n, secs, at } } }] → { looked, habits: [{ kind, runs, n, secs, worst }] }, the ones in most runs first
export function usual(list) {
  const kinds = new Map();
  for (const { run, found } of list) {
    for (const [kind, { n, secs, at }] of Object.entries(found)) {
      const k = kinds.get(kind) || kinds.set(kind, { kind, runs: 0, n: 0, secs: 0, worst: null }).get(kind);
      k.runs++;
      k.n += n;
      k.secs += secs;
      if (!k.worst || secs > k.worst.secs) k.worst = { id: run.id, map: run.map, time: run.time, date: run.date, secs, at };
    }
  }
  return { looked: list.length, habits: [...kinds.values()].filter((k) => k.runs > 1 || list.length < 2).sort((a, b) => b.runs - a.runs || b.secs - a.secs) };
}
