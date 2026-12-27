// A challenge between two players (/surf?challenge): three maps for a week, and the fastest time set in it wins each. Nobody
// has to send anything: the maps come from who the two are and which week it is, so both apps have the same ones, and the times are on
// Momentum Mod for everybody. A week starts on monday, at midnight UTC.
import { hash } from "./day.js";

const DAY = 86400000, WEEK = 7 * DAY, MONDAY = Date.UTC(2024, 0, 1);
// the tiers of the three maps
export const LEVELS = { easy: [1, 1, 2], normal: [1, 2, 3], hard: [3, 4, 5] };
// back: how many weeks ago → { key: its monday, from, to }
export function weekOf(now = Date.now(), back = 0) {
  const from = MONDAY + (Math.floor((now - MONDAY) / WEEK) - back) * WEEK;
  return { key: new Date(from).toISOString().slice(0, 10), from, to: from + WEEK };
}
// maps: ?maps=1's · a, b: the players' Momentum ids, whichever way round. Every map draws a number and the highest of its tier wins, as
// for the map of the day (src/day.js): one that's added during the week changes nothing
export function mapsFor(maps, a, b, week, level = "normal") {
  const who = [a, b].sort((x, y) => x - y).join(" "), out = [];
  for (const [i, tier] of (LEVELS[level] || LEVELS.normal).entries()) {
    const fits = maps.filter((m) => m.ranked && !(m.added >= week.from) && Math.floor(m.tier) === tier && !out.includes(m)).map((m) => ({ m, n: hash(`${week.key} ${who} ${level} ${i} ${m.map.toLowerCase()}`) }));
    const best = fits.reduce((x, y) => (!x || y.n > x.n || (y.n === x.n && y.m.map < x.m.map) ? y : x), null);
    if (best) out.push(best.m);
  }
  return out;
}
// runs: Momentum's, of one player on one map → the fastest of that week { time, runs: how many }, or null
export function bestIn(runs, { from, to }) {
  const its = runs.map((r) => ({ time: r.time, at: Date.parse(r.createdAt) })).filter((r) => r.at >= from && r.at < to);
  return its.length ? { time: Math.min(...its.map((r) => r.time)), runs: its.length } : null;
}
const HAIR = 5e-4;
export const winner = ({ me, them }) => (!me && !them ? null : !them ? "me" : !me ? "them" : Math.abs(me.time - them.time) < HAIR ? "tie" : me.time < them.time ? "me" : "them");
export function score(rows) {
  const won = rows.map(winner);
  return { me: won.filter((w) => w === "me").length, them: won.filter((w) => w === "them").length, played: won.some(Boolean) };
}
