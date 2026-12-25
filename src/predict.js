// The time I'd likely get on a map: from the group I usually get on maps of its tier (src/level.js), and the time at that
// place of its leaderboard. Tried on 75 of the owner's finished maps (Dec 2026), each as if it wasn't finished: half within 3% of
// the real time, three quarters within 7.5%. A leaderboard with fewer than 50 runs has no such places: then
// it's what the middle half of the others needed (going by my stage pbs was no closer: 69 runs on 4 maps, 1.2 to 54 times them). In the stats process (src/worker.js).
import { median } from "../site/public/surf-depth.js";

const ENOUGH = 5, STRUNG = 1.15; // pbs it goes by at least · a whole run next to its stage pbs added up, when mine don't say
const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
// the places a quarter, half and three quarters down
export const quarters = (total) => [0.25, 0.5, 0.75].map((s) => Math.max(1, Math.ceil(total * s)));

// rows: my pbs (level.js onMomentum), without the map itself
// → { level, good, bad: a quarter of my pbs is better, or worse, n: how many it goes by, tiers: how far from this tier } or null
export function usualHere(rows, tier) {
  if (tier == null) return null;
  for (const tiers of [0, 1, 2]) {
    const all = rows.filter((r) => r.tier != null && Math.abs(r.tier - tier) <= tiers).map((r) => r.level).sort((a, b) => a - b);
    if (all.length >= ENOUGH) return { level: median(all), good: at(all, 0.25), bad: at(all, 0.75), n: all.length, tiers };
  }
  return null;
}

// how much slower my whole runs are than my stage pbs added up. runs: every run of mine (src/history.js named)
export function strung(runs) {
  const maps = new Map();
  for (const r of runs) {
    if (!r.map || !/^(?:main|s\d+)$/.test(r.track)) continue;
    const m = maps.get(r.map) || maps.set(r.map, new Map()).get(r.map);
    m.set(r.track, Math.min(r.time, m.get(r.track) ?? Infinity));
  }
  const all = [...maps.values()].flatMap((m) => {
    const main = m.get("main"), stages = [...m].filter(([t]) => t !== "main"), last = Math.max(0, ...stages.map(([t]) => Number(t.slice(1))));
    return main && last > 1 && stages.length === last ? [main / stages.reduce((s, [, t]) => s + t, 0)] : [];
  });
  return all.length < ENOUGH ? STRUNG : Math.min(2, Math.max(1, median(all)));
}
// a run with my stage pbs. count: the map's stages · pbs: mine on them ({ trackNum, time }) · wr: never under the record
// → { done, count, sum, time: null until I have all of them }, or null: no stages, or none done
export function wholeRun(count, pbs, runs, wr = null) {
  const best = new Map(pbs.filter((r) => r.trackNum <= count).map((r) => [r.trackNum, r.time]));
  if (count < 2 || !best.size) return null;
  const sum = [...best.values()].reduce((s, t) => s + t, 0);
  return { done: best.size, count, sum, time: best.size === count ? Math.max(sum * strung(runs), wr || 0) : null };
}
