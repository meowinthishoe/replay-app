// Momentum's beta surf maps as they were when this version was made (src/beta-maps.json, from scripts/beta-maps.mjs).
// The site's code keeps that list in its database and looks at some of it again every few hours. On a new computer it
// isn't there yet, and then it asks for every map by itself: some 280 questions, where Momentum allows 200 a minute.
// "What next", completion and the points plan waited over a minute for that. So it starts from the list that comes along.
import { readFileSync } from "node:fs";

export const KEY = "surf:completion:beta1"; // where the site's code looks for it (betaSurfMaps)
const SOON = 5 * 60000; // ms: then it looks for what changed since, as it does with a list of its own

// whether the site's code would take it: it starts all over with one that isn't like its own
export const usable = (list) =>
  Number.isInteger(list?.scannedTo) && [list.beta, list.hidden].every((ids) => Array.isArray(ids) && ids.every(Number.isInteger)) &&
  Array.isArray(list.maps) && list.maps.length > 0 && list.maps.every((m) => Number.isInteger(m?.id) && typeof m.map === "string" && Array.isArray(m.lb) && "finishers" in m);

export function seedBeta(store, { now = Date.now, read = () => readFileSync(new URL("beta-maps.json", import.meta.url), "utf8") } = {}) {
  try {
    if (store.run([["EXISTS", KEY]])[0].result) return false; // (its own is newer)
    const list = JSON.parse(read());
    if (!usable(list)) return false;
    // (NX: never over one that's there)
    return store.run([["SET", KEY, JSON.stringify({ ...list, until: now() + SOON }), "EX", String(30 * 86400), "NX"]])[0].result === "OK";
  } catch (err) {
    // (without it the app works as before, only slower the first time)
    console.error("couldn't read the list of beta maps:", err.message);
    return false;
  }
}

// The maps that recommendations (?recommend=) say I haven't finished. The site's code finds my runs on beta maps in the
// background, which can take minutes, and keeps what it found for half an hour: until then, maps I've finished are
// among them. So each beta map it comes with is looked up on its own leaderboard first.
const NOT_YET = 2 * 60000; // ms: how long a map without a time of mine isn't asked about again
export class Unfinished {
  // mine(id): my runs on a map's leaderboard, straight from Momentum
  constructor({ mine, now = Date.now }) {
    Object.assign(this, { mine, now, done: new Set(), none: new Map() });
  }
  // (again: also the ones that were looked up just now)
  async #is(id, again) {
    if (this.done.has(id)) return false;
    if (!again && this.now() - this.none.get(id) < NOT_YET) return true;
    // (one that can't be looked up is left out: better a map less than one that's finished)
    const runs = await this.mine(id).catch(() => null);
    if (runs?.length) this.done.add(id);
    else if (runs) this.none.set(id, this.now());
    return !!runs && !runs.length;
  }
  // d: the answer to ?recommend=, about me → the same without beta maps I've finished
  async only(d, { again = false } = {}) {
    const beta = d?.mmNew?.beta;
    if (!Array.isArray(beta) || !beta.length) return d;
    const open = await Promise.all(beta.map((m) => this.#is(m.mapID, again)));
    return { ...d, mmNew: { ...d.mmNew, beta: beta.filter((_m, i) => open[i]) } };
  }
}
