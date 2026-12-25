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
