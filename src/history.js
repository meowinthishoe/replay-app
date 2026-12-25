// Every run of mine Momentum Mod knows (it keeps them all, not only pbs), for my year and the map diary. Newest first,
// a hundred at a time: read once, and after that only what's new.
const URL_ = "https://api.momentum-mod.org/v1/runs", PAGE = 100, PAGES = 300;
const EVERY = 5 * 60000; // looked for new ones at most this often
const SURF = 1;

// get()'s runs with their maps' names → [{ map, time, date, track }] (map: null when it isn't on Momentum's list any more)
// maps: that list. Without it no run would have a map, and the ones the game saved here would all count twice
export function named(runs, maps) {
  if (!maps?.length) throw new Error("momentum mod's list of maps couldn't be read");
  const names = new Map(maps.map((m) => [m.id, m.map.toLowerCase()]));
  return runs.map(([, id, kind, num, time, date]) => ({ map: names.get(id) || null, time, date, track: kind === 1 ? `s${num}` : kind === 2 ? `b${num}` : "main" }));
}

export class History {
  // me: my Momentum ID · store: src/store.js · fetch: src/gate.js's
  constructor({ me, store, fetch, now = Date.now }) {
    Object.assign(this, { store, fetch, me, now, key: `app:history:${me}`, busy: null });
  }
  get #kept() {
    return JSON.parse(this.store.run([["GET", this.key]])[0].result || "null");
  }
  async #page(i) {
    const res = await this.fetch(`${URL_}?userID=${this.me}&take=${PAGE}&skip=${i * PAGE}`, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`momentum mod answered ${res.status}`);
    const d = await res.json();
    if (!Array.isArray(d.data)) throw new Error("momentum mod gave no runs");
    return d;
  }
  async #read(known) {
    const have = new Set(known.map((r) => r[0])), fresh = new Map();
    let total = null, met = false;
    for (let i = 0; i < PAGES && !met; i++) {
      const d = await this.#page(i);
      total = d.totalCount ?? total;
      for (const r of d.data) {
        if (have.has(r.id)) met = true;
        else fresh.set(r.id, [r.id, r.mapID, r.gamemode === SURF && !r.style ? r.trackType : -1, r.trackNum, Math.round(r.time * 1e5) / 1e5, Date.parse(r.createdAt)]);
      }
      if (d.data.length < PAGE) break;
    }
    return { runs: [...fresh.values(), ...known], total };
  }
  // → [[id, map's id, track's kind, track's number, time, date]], surf only
  async get() {
    if (this.me == null) return [];
    const kept = this.#kept;
    if (!kept || this.now() - kept.at > EVERY) {
      this.busy ??= (async () => {
        let { runs, total } = await this.#read(kept?.runs || []);
        // (some were taken away on Momentum: all of it again)
        if (kept && total != null && total < runs.length) ({ runs } = await this.#read([]));
        this.store.run([["SET", this.key, JSON.stringify({ at: this.now(), runs })]]);
        return runs;
      })().finally(() => (this.busy = null));
      try {
        return (await this.busy).filter((r) => r[2] >= 0);
      } catch (err) {
        if (!kept) throw err;
      }
    }
    return kept.runs.filter((r) => r[2] >= 0);
  }
}
