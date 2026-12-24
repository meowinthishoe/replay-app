// The practice list: stages (parts of a run) to get better at. One is done once a full run of mine is faster there than
// my best was when it was put on the list. Kept in the settings.
import { split } from "./best.js";

export const MOST = 40;
const KEPT = 20; // done ones that stay on the list
const HASH = /^[0-9a-f]{40}$/;
// who to race there: the record, the next group up, or a run just above mine that's faster on that part (src/ahead.js)
export const GHOSTS = ["wr", "next", "near"];

export class Practice {
  // settings: src/settings.js · library: src/library.js · done(item): one was just done, whoever noticed it first
  constructor({ settings, library, done = () => {}, now = Date.now }) {
    Object.assign(this, { settings, library, done, now });
  }
  get items() {
    return this.settings.get("practice") || [];
  }
  #save(items) {
    const done = items.filter((x) => x.done).sort((a, b) => b.done.at - a.done.at).slice(0, KEPT);
    this.settings.set({ practice: [...items.filter((x) => !x.done), ...done] });
  }
  #mine(map) {
    return this.library.runs.filter((r) => r.mine && !r.style && r.track === "main" && r.map === map);
  }
  // run: the one it was lost in · row: { key, label, from, to } of its recap · wr: { hash, time, player } to race against
  add(run, row, { wr = null } = {}) {
    if (run.track !== "main" || run.style) return { error: "only parts of a full run can go on the list" };
    if (this.items.some((x) => !x.done && x.map === run.map && x.key === row.key)) return { already: true };
    if (this.items.filter((x) => !x.done).length >= MOST) return { error: `there are ${MOST} on the list already: finish or remove some first` };
    const times = [run, ...this.#mine(run.map)].map((r) => split(r, row.key)).filter((t) => t != null);
    if (!times.length) return { error: "that part has no time in this run" };
    this.#save([{
      id: `${run.map} ${row.key}`, map: run.map, key: row.key, label: row.label, goal: Math.min(...times), run: run.id, a: row.from, b: row.to, at: this.now(),
      wr: HASH.test(wr?.hash || "") ? { hash: wr.hash, time: wr.time, label: `wr ${wr.player || ""}`.trim() } : null, done: null,
    }, ...this.items.filter((x) => !(x.map === run.map && x.key === row.key))]);
    return { added: true };
  }
  // ghost: { hash, time, label, secs } of src/ahead.js, or null: the record again
  setGhost(id, which, ghost) {
    const its = which === "wr" || !HASH.test(ghost?.hash || "") ? null : { kind: which, hash: ghost.hash, time: ghost.time, label: String(ghost.label).slice(0, 80), secs: ghost.secs ?? null, ...(ghost.slower && { slower: true }) };
    this.#save(this.items.map((x) => (x.id === id ? { ...x, ghost: its } : x)));
  }
  remove(id) {
    this.#save(this.items.filter((x) => x.id !== id));
  }
  // → the ones that were just done, by a run from after they were put on the list
  check() {
    const news = [], items = this.items.map((x) => {
      if (x.done) return x;
      const better = this.#mine(x.map).filter((r) => r.date > x.at).map((r) => ({ r, secs: split(r, x.key) })).filter((t) => t.secs != null && t.secs < x.goal - 5e-4).sort((a, b) => a.r.date - b.r.date)[0];
      if (!better) return x;
      const done = { ...x, done: { at: better.r.date, secs: better.secs, run: better.r.id } };
      news.push(done);
      return done;
    });
    if (news.length) this.#save(items);
    for (const x of news) this.done(x);
    return news;
  }
  // with how close I've come since, and whether its run is still in the folder
  view() {
    this.check();
    return this.items.map((x) => {
      const mine = this.#mine(x.map), pb = Math.min(...mine.map((r) => r.time)), since = mine.filter((r) => r.date > x.at).map((r) => split(r, x.key)).filter((t) => t != null);
      return { ...x, tries: since.length, closest: since.length ? Math.min(...since) : null, there: !!this.library.find(x.run), passed: !!x.ghost && !x.ghost.slower && pb <= x.ghost.time };
    });
  }
}
