// My milestones on Momentum Mod (/surf?milestones): the first map of every tier, the 100th map, the 1,000th run, …, when each
// was, and what's next. Everything is worked out from my runs, which Momentum keeps all of. It doesn't keep what place a run had at
// the time, so places are the ones my pbs have now.
import { dayOf } from "./session.js";

const DAY = 86400000;
const MARKS = {
  maps: [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500], runs: [100, 500, 1000, 2500, 5000, 10000, 20000, 50000], stages: [50, 100, 250, 500, 1000, 2000], bonuses: [10, 25, 50, 100, 250, 500],
  days: [10, 25, 50, 100, 200, 365, 500, 1000], row: [3, 7, 14, 30, 60, 100, 365],
};
const POINTS = [1, 2.5, 5, 10, 15, 20, 30, 40, 50, 75, 100, 150, 200, 300, 500].map((n) => n * 1000);
const PLACES = [[1, "a record"], [10, "a top 10 place"], [50, "a top 50 place"], [100, "a top 100 place"]];
const NAMES = { maps: ["map", "finished"], runs: ["run", ""], stages: ["stage", "finished"], bonuses: ["bonus", "finished"], days: ["day", "played"] };
export const nth = (n) => `${n.toLocaleString("en-US")}${n % 100 >= 11 && n % 100 <= 13 ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th"}`;

// runs: [{ map, time, date, track }] · maps: ?maps=1's, for the tiers · pbs: ?all=1's · history: [[day, points]] of the picked system
// → { done: [{ at, what, map? }], the newest first, next: [{ what, have, want }], the closest first }
export function milestones({ runs, maps = [], pbs = [], history = [] }) {
  const tier = new Map([...pbs, ...maps].filter((m) => m.map && m.tier != null).map((m) => [m.map.toLowerCase(), Math.floor(Number(m.tier))]));
  const seen = { maps: new Set(), stages: new Set(), bonuses: new Set(), days: new Set() }, tiers = new Set(), done = [], count = { runs: 0, row: 0 };
  const say = (at, what, map) => done.push({ at, what, ...(map && { map }) });
  const mark = (kind, n, r) => MARKS[kind].includes(n) && say(r.date, [`${nth(n)} ${NAMES[kind][0]}`, NAMES[kind][1]].filter(Boolean).join(" "), kind === "days" ? null : r.map);
  const add = (kind, key, r) => {
    if (seen[kind].has(key)) return false;
    seen[kind].add(key);
    mark(kind, seen[kind].size, r);
    return true;
  };
  // (Momentum's list of my runs leaves beta maps out: my pbs there are in the others)
  const names = new Set(runs.filter((r) => r.track === "main").map((r) => r.map)), betas = pbs.filter((p) => p.map && !names.has(p.map.toLowerCase())).map((p) => ({ map: p.map.toLowerCase(), date: p.date, track: "main" }));
  let row = 0, last = null;
  for (const r of [...runs, ...betas].filter((r) => r.date > 0).sort((a, b) => a.date - b.date)) {
    mark("runs", ++count.runs, r);
    const day = dayOf(r.date);
    if (add("days", day, r)) {
      const at = Date.parse(day);
      row = last != null && at - last === DAY ? row + 1 : 1;
      last = at;
      if (row > count.row) {
        count.row = row;
        if (MARKS.row.includes(row)) say(r.date, `${row} days in a row`);
      }
    }
    if (!r.map) continue;
    if (r.track[0] === "s" && add("stages", `${r.map} ${r.track}`, r) && seen.stages.size === 1) say(r.date, "first stage finished", r.map);
    if (r.track[0] === "b" && add("bonuses", `${r.map} ${r.track}`, r) && seen.bonuses.size === 1) say(r.date, "first bonus finished", r.map);
    if (r.track !== "main" || !add("maps", r.map, r)) continue;
    if (seen.maps.size === 1) say(r.date, "first map finished", r.map);
    const t = tier.get(r.map);
    if (t >= 1 && !tiers.has(t)) {
      tiers.add(t);
      // (the very first map says enough by itself)
      if (seen.maps.size > 1) say(r.date, `first tier ${t}`, r.map);
    }
  }
  const dated = pbs.filter((p) => p.rank >= 1 && p.date > 0).sort((a, b) => a.date - b.date);
  let better = Infinity;
  for (const [most, name] of PLACES) {
    // (a record is in the top 10 as well: only the one that says the most of the same run)
    const p = dated.find((p) => p.rank <= most);
    if (p && p.date < better) say(p.date, `first run that's ${name} now`, p.map);
    if (p) better = Math.min(better, p.date);
  }
  // (what I had already on the first day that's known: nobody knows since when)
  const days = [...history].sort(([a], [b]) => (a < b ? -1 : 1)), start = days[0]?.[1] ?? Infinity;
  for (const n of POINTS) {
    const at = n > start && days.find(([, p]) => p >= n);
    if (at) say(new Date(`${at[0]}T12:00:00`).getTime(), `${n.toLocaleString("en-US")} points`);
  }
  const now = days.at(-1)?.[1];
  const next = [
    ["maps", "maps finished", seen.maps.size], ["runs", "runs", count.runs], ["stages", "stages finished", seen.stages.size], ["bonuses", "bonuses finished", seen.bonuses.size], ["days", "days played", seen.days.size], ["row", "days in a row", count.row],
  ].map(([k, what, have]) => ({ what, have, want: MARKS[k].find((n) => n > have) }));
  if (now != null) next.push({ what: "points", have: now, want: POINTS.find((n) => n > now) });
  return { done: done.sort((a, b) => b.at - a.at), next: next.filter((x) => x.want && x.have > 0).sort((a, b) => b.have / b.want - a.have / a.want), tiers: [...tiers].sort((a, b) => a - b) };
}
