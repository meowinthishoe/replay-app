// How long I played, from the runs I finished. A stage's run is a part of the full run it was done in: the same minutes only
// count once. Runs that weren't finished aren't kept anywhere, so it's always less than what the game says.
import { dayOf } from "./session.js";

// runs: [{ map, time: seconds, date: when it ended }] → [{ map, from, to }], in order, never two at once
export function pieces(runs) {
  const all = runs.filter((r) => r.date > 0 && r.time > 0).map((r) => ({ map: r.map, from: r.date - r.time * 1000, to: r.date })).sort((a, b) => a.from - b.from || b.to - a.to), out = [];
  let end = -Infinity;
  for (const r of all) {
    const from = Math.max(r.from, end);
    if (from >= r.to) continue;
    out.push({ map: r.map, from, to: r.to });
    end = r.to;
  }
  return out;
}
export const sum = (list) => list.reduce((t, p) => t + p.to - p.from, 0);
// the monday of a week, at its start here
export function monday(at) {
  const d = new Date(at);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}
const month = (at) => new Date(new Date(at).getFullYear(), new Date(at).getMonth(), 1).getTime();
// by: "week" or "month" → the last n of them [{ from, ms, days }], the one we're in last, ones without anything too
export function over(list, by, n, now = Date.now()) {
  const start = by === "month" ? month : monday, starts = [start(now)];
  while (starts.length < n) starts.unshift(start(starts[0] - 1));
  const at = new Map(starts.map((from) => [from, { from, ms: 0, days: new Set() }]));
  for (const p of list) {
    const x = at.get(start(p.to));
    if (x) (x.ms += p.to - p.from), x.days.add(dayOf(p.to));
  }
  return [...at.values()].map((x) => ({ ...x, days: x.days.size }));
}
// → [{ map, ms }], the most first (map null: it isn't on Momentum any more)
export const byMap = (list) => [...Map.groupBy(list, (p) => p.map)].map(([map, ps]) => ({ map, ms: sum(ps), last: ps.at(-1).to })).sort((a, b) => b.ms - a.ms);
