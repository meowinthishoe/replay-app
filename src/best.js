// The best possible time on a map: my fastest go at each stage (between checkpoints on a linear map), out of every full
// run the game saved, added up. Runs as src/library.js has them.
import { labels, parts, starts } from "./recap.js";

const LATELY = 20, SOME = 3; // the newest runs that count for what's usual, and how many it takes
const ms = (v) => Math.round(v * 1000) / 1000;
const middle = (list) => {
  const s = [...list].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : ms((s[m - 1] + s[m]) / 2);
};
const full = (r) => r.track === "main" && !r.style && r.points?.length > 0;
const shape = (run) => starts(run).map((p) => p.key).join(" ");

// a run's time on one of its parts ("stage/checkpoint"), or null
export function split(run, key) {
  const at = starts(run), i = at.findIndex((p) => p.key === key);
  return i < 0 ? null : parts(run, at)[i];
}

// runs: mine on one map → { map, runs, pb: { id, time, date }, total, gap, rows, worst }, or null: nothing to add up
// rows: [{ key, label, secs, id (whose run), date, pb, lost, usual, alone }], alone: my time on that stage by itself
// usual: what I normally get there, the middle one of my newest runs (null: too few), for the whole map in usual too
// shaky: the row where that's the furthest from my best
// total: null when a part has no time · worst: the row my pb loses the most in
export function best(runs) {
  const mains = runs.filter(full).sort((a, b) => a.time - b.time), pb = mains[0];
  if (!pb) return null;
  // (a map can have been changed since: only the runs that go through the same parts as the pb)
  const like = shape(pb), same = mains.filter((r) => shape(r) === like), at = starts(pb), names = labels(pb, at), mine = parts(pb, at);
  if (at.length < 2) return null;
  const all = same.map((r) => ({ r, parts: parts(r, at) }));
  const lately = [...all].sort((a, b) => (b.r.date || 0) - (a.r.date || 0)).slice(0, LATELY);
  const normal = (list) => (list.length >= SOME ? middle(list) : null);
  const rows = at.map((p, i) => {
    const top = all.reduce((a, x) => (x.parts[i] != null && (!a || x.parts[i] < a.parts[i]) ? x : a), null), secs = top?.parts[i] ?? null;
    const stage = runs.filter((r) => r.track === `s${p.stage}` && !r.style && at.some((x) => x.stage > 1)).reduce((t, r) => Math.min(t, r.time), Infinity);
    return { key: p.key, label: names[i], secs, id: top?.r.id ?? null, date: top?.r.date ?? null, pb: mine[i], lost: secs == null || mine[i] == null ? null : ms(mine[i] - secs), usual: normal(lately.map((x) => x.parts[i]).filter((t) => t != null)), alone: Number.isFinite(stage) ? stage : null };
  });
  const total = rows.some((r) => r.secs == null) ? null : ms(rows.reduce((t, r) => t + r.secs, 0));
  const worst = rows.reduce((a, r, i) => (r.lost > 0 && (a < 0 || r.lost > rows[a].lost) ? i : a), -1);
  const off = (r) => (r.usual == null || r.secs == null ? 0 : ms(r.usual - r.secs)), shaky = rows.reduce((a, r, i) => (off(r) > (a < 0 ? 0 : off(rows[a])) ? i : a), -1);
  return { map: pb.map, runs: same.length, pb: { id: pb.id, time: pb.time, date: pb.date }, total, gap: total == null ? null : ms(Math.max(0, pb.time - total)), rows, worst: worst < 0 ? null : worst, usual: normal(lately.map((x) => x.r.time)), shaky: shaky < 0 ? null : shaky };
}

// every map with two or more full runs of mine, the ones with the most in them first
export function bests(runs) {
  const maps = new Map();
  for (const r of runs) if (r.mine && !r.style) maps.set(r.map, [...(maps.get(r.map) || []), r]);
  return [...maps.values()].map(best).filter((b) => b?.runs > 1 && b.total != null).sort((a, b) => b.gap / b.pb.time - a.gap / a.pb.time);
}
