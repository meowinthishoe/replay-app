// My week, worked out from what's there: the last seven days, next to the seven before them.
import { dayOf } from "./session.js";

const DAY = 86400000, WEEK = 7 * DAY;
export const spans = (now = Date.now()) => [{ from: now - WEEK, to: now }, { from: now - 2 * WEEK, to: now - WEEK }];
// what I had at a moment, from [["2026-12-24", total], …]. Those days end at midnight UTC, which is another time here: it's
// the one that ended nearest to the moment, and what my pbs in between brought (gained: [{ date, points }]) is added, or
// taken off when it ended after it
const endOf = (day) => Date.parse(`${day}T00:00:00Z`) + DAY;
export function totalAt(history, at, gained = []) {
  let had = null;
  for (const [d, n] of history || []) if (endOf(d) - DAY / 2 <= at) had = [endOf(d), n];
  if (!had) return null;
  const [end, n] = had, between = (from, to) => gained.reduce((s, g) => (g.date >= from && g.date < to ? s + g.points : s), 0);
  return n + between(end, at) - between(at, end);
}
// what my newest pbs brought, with when → [{ date, points }]. recent: momentum's half of my stats has the newest few, with
// what each gave · p: a game's points, with what changed in the last seven days · rows: my pb on every map [{ map, date }]
export function dated({ recent, p, rows = [], sys }) {
  const out = new Map(), when = new Map(rows.map((r) => [r.map.toLowerCase(), r.date]));
  for (const c of p?.gained?.week?.changes || []) {
    const map = c.map.toLowerCase();
    if (c.mine && when.get(map) > 0) out.set(map, { date: when.get(map), points: c.points });
  }
  for (const r of recent || []) {
    const points = r.pbGainBy?.[sys]?.gain;
    if (r.date > 0 && typeof points === "number") out.set(r.map.toLowerCase(), { date: r.date, points });
  }
  return [...out.values()];
}
// runs: every run of mine on Momentum [{ map, time, date, track }] · ksf: my pbs there [{ map, date }]
// → { runs, maps, days, pbs: main times that were faster than every one before, firsts: maps finished for the first time,
// ksf: pbs there, improved: { map, from, to } }
export function span(runs, ksf, { from, to }) {
  const best = new Map(), start = new Map(), maps = new Set(), days = new Set();
  let n = 0, pbs = 0, firsts = 0;
  for (const r of [...runs].filter((r) => r.date > 0 && r.map).sort((a, b) => a.date - b.date)) {
    if (r.date > to) break;
    const key = `${r.map} ${r.track}`, was = best.get(key), inside = r.date > from, better = was != null && r.time < was - 5e-4;
    if (was == null || r.time < was) best.set(key, r.time);
    if (!inside) continue;
    n++;
    maps.add(r.map);
    days.add(dayOf(r.date));
    if (r.track !== "main") continue;
    if (was == null) firsts++;
    if (better) pbs++;
    if (!start.has(r.map)) start.set(r.map, was ?? null);
  }
  const there = ksf.filter((r) => r.date > from && r.date <= to);
  for (const r of there) maps.add(r.map.toLowerCase()), days.add(dayOf(r.date));
  const [improved] = [...start].filter(([, was]) => was != null).map(([map, was]) => ({ map, from: was, to: best.get(`${map} main`) })).filter((x) => x.from - x.to > 5e-4).sort((a, b) => (b.from - b.to) / b.from - (a.from - a.to) / a.from);
  return { runs: n, maps: maps.size, days: days.size, pbs, firsts, ksf: there.length, improved: improved || null };
}
// the groups I moved up in: changes, of the points of the last week (?mine: [{ map, from, to, points, mine }])
export const moved = (changes) => (changes || []).filter((c) => c.mine && c.from && c.points > 0 && c.to && c.to !== c.from).map(({ map, from, to, points }) => ({ map, from, to, points }));
// points: { week: what the last seven days brought, history, dated: as above } → [this week's, the one's before], null where it isn't known
export function gains({ week, history, total, dated }, now = Date.now()) {
  const [a, b] = [totalAt(history, now - WEEK, dated), totalAt(history, now - 2 * WEEK, dated)];
  return [week ?? (a == null || total == null ? null : total - a), a == null || b == null ? null : a - b];
}
// the points a calendar year brought (january 1 to december 31, or up to now), or null: it isn't known
// p: { total, history, estUntil }. With days that are estimated the history goes back to my first pb, so there was nothing
// before it, unless it's cut off: it's kept for about three years
const KEPT = 1095 * DAY;
export function yearGain(p, year, now = Date.now()) {
  const history = p?.history || [], at = (y) => history.filter(([d]) => d <= `${y}-12-31`).at(-1)?.[1] ?? null;
  const end = year === new Date(now).getFullYear() ? p?.total ?? null : at(year), before = at(year - 1);
  if (end == null || !history.length) return null;
  return before != null ? end - before : p.estUntil && Date.parse(history[0][0]) > now - KEPT ? end : null;
}
