// Tonight, worked out from what's there: when the last session was, what was played in it, and what to play next.
const GAP = 3 * 3600000; // a longer break than this ends a session
export const secsOf = (time) => (typeof time === "number" ? time : typeof time === "string" && /^[\d:.]+$/.test(time) ? time.split(":").reduce((t, x) => t * 60 + Number(x), 0) : 0);

// runs: files of mine in the game's folder [{ map, time, date, track }] · pbs: [{ game, map, time, date, gain, … }]
// → { from, to, maps: [{ map, runs, pbs }], pbs, runs, points: { momentum, ksf } }, or null: nothing yet
export function session(runs, pbs, now = Date.now()) {
  const all = [...runs.map((r) => ({ r, at: r.date, from: r.date - r.time * 1000 })), ...pbs.map((p) => ({ p, at: p.date, from: p.date - secsOf(p.time) * 1000 }))]
    .filter((x) => x.at > 0 && x.at <= now + 60000).sort((a, b) => b.at - a.at);
  if (!all.length) return null;
  const mine = [];
  let from = Infinity;
  for (const x of all) {
    if (mine.length && from - x.at > GAP) break;
    mine.push(x);
    from = Math.min(from, x.from);
  }
  const maps = new Map(), of = (name) => maps.get(name) || maps.set(name, { map: name, runs: 0, pbs: 0 }).get(name);
  for (const { r, p } of mine) r ? of(r.map).runs++ : of(p.map.toLowerCase()).pbs++;
  const set = mine.filter((x) => x.p).map((x) => x.p);
  const points = (game) => {
    const gains = set.filter((p) => p.game === game && typeof p.gain === "number").map((p) => p.gain);
    return gains.length ? gains.reduce((a, b) => a + b, 0) : null;
  };
  return {
    from, to: mine[0].at, runs: mine.filter((x) => x.r).length, pbs: set,
    maps: [...maps.values()].sort((a, b) => b.pbs - a.pbs || b.runs - a.runs), points: { momentum: points("momentum"), ksf: points("ksf") },
  };
}
// what a session's new pbs gave on Momentum in one points system, or null: it isn't known for any of them
export function gainIn(s, sys) {
  const all = s.pbs.map((p) => p.gains?.[sys]).filter((g) => typeof g === "number");
  return all.length ? all.reduce((t, g) => t + g, 0) : null;
}
// the last session on each game (null: none there). The replays in the game's folder are momentum's
export const sessions = (runs, pbs, now = Date.now()) => ({
  momentum: session(runs, pbs.filter((p) => p.game === "momentum"), now), ksf: session([], pbs.filter((p) => p.game === "ksf"), now),
});
export const isTonight = (s, now = Date.now()) => !!s && now - s.to < 12 * 3600000;
export function long(ms) {
  const m = Math.max(1, Math.round(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

// tonight's list: up to five maps, from goals that aren't done, maps I'm faster on in the other game, maps with most stages done, ones closest to a better
// place and ones to play next. Each kind gets its turn; "another list" (turn: 1, 2, …) goes further down each
export function pick({ goals = [], other = [], almost = [], improve = [], next = [] }, turn = 0, most = 5) {
  const kinds = [goals, other, almost, improve, next].filter((l) => l.length), taken = new Set(), out = [];
  const at = kinds.map((l) => (turn * 2) % l.length), tried = kinds.map(() => 0);
  while (out.length < most && kinds.some((l, i) => tried[i] < l.length)) {
    kinds.forEach((l, i) => {
      while (tried[i] < l.length && out.length < most) {
        const x = l[(at[i] + tried[i]++) % l.length];
        if (taken.has(x.map.toLowerCase())) continue;
        taken.add(x.map.toLowerCase());
        out.push({ ...x, done: false });
        break;
      }
    });
  }
  return out;
}
// the list from one game's maps or from both ({ momentum: kinds, ksf: kinds }, as pick() takes them): with both they take
// turns, and one that has too few leaves its places to the other
export function pickFrom(games, turn = 0, most = 5) {
  const lists = Object.values(games).map((kinds) => pick(kinds, turn, most)), taken = new Set(), out = [];
  for (let i = 0; i < most; i++) {
    for (const x of lists.map((l) => l[i])) {
      if (!x || out.length >= most || taken.has(x.map.toLowerCase())) continue;
      taken.add(x.map.toLowerCase());
      out.push(x);
    }
  }
  return out;
}

// ── my year ──
const DAY = 86400000;
// the day a run was on, here: "2026-12-24"
export function dayOf(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// how many days in a row I've played up to now, and whether today is one of them (it can still be: then yesterday counts)
// days: a Set of dayOf's
export function streakOf(days, now = Date.now()) {
  const d = new Date(now), at = (back) => dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() - back)), today = days.has(at(0));
  let n = 0;
  while (days.has(at(n + (today ? 0 : 1)))) n++;
  return { n, today };
}
export const yearsOf = (runs) => [...new Set(runs.map((r) => new Date(r.date).getFullYear()))].sort((a, b) => b - a);
// runs: [{ map, time, date, track }] · ksf: my pbs there [{ map, date }], which only count for the days
// (month: the one with most runs, or with most of ksf's pbs when there are no runs)
// → { days: { day: { runs, maps, bests, ksf, pbs: new bests, first times and ksf's } }, runs, maps, ksf, played, streak, bests, firsts, most, improved, month }
// bests: runs faster than every one before · firsts: maps finished for the first time · streak: the most days in a row
// most: { map, runs } · improved: { map, from, to } the main time that dropped the most, for its length
export function yearOf(runs, year, ksf = []) {
  const days = {}, best = new Map(), first = new Map(), maps = new Map(), firsts = new Set(), months = Array(12).fill(0);
  let count = 0, bests = 0;
  for (const r of [...runs].filter((r) => r.date > 0).sort((a, b) => a.date - b.date)) {
    const key = `${r.map} ${r.track}`, was = best.get(key), now = new Date(r.date).getFullYear();
    if (now > year) break;
    const better = r.map && was != null && r.time < was - 5e-4;
    if (r.map && (was == null || r.time < was)) best.set(key, r.time);
    if (now < year) continue;
    const d = (days[dayOf(r.date)] ??= { runs: 0, maps: [], bests: 0 });
    count++;
    d.runs++;
    months[new Date(r.date).getMonth()]++;
    if (better) bests++, d.bests++;
    if (better || (r.map && was == null)) d.pbs = (d.pbs || 0) + 1;
    if (!r.map) continue;
    if (!d.maps.includes(r.map)) d.maps.push(r.map);
    maps.set(r.map, (maps.get(r.map) || 0) + 1);
    if (r.track !== "main") continue;
    if (was == null) firsts.add(r.map);
    // (where this year started: the best from before it, or the year's first run)
    if (!first.has(r.map)) first.set(r.map, was ?? r.time);
  }
  const there = ksf.filter((r) => new Date(r.date).getFullYear() === year);
  for (const r of there) {
    const d = (days[dayOf(r.date)] ??= { runs: 0, maps: [], bests: 0 });
    d.ksf = (d.ksf || 0) + 1;
    d.pbs = (d.pbs || 0) + 1;
    if (!count) months[new Date(r.date).getMonth()]++;
    if (!d.maps.includes(r.map)) d.maps.push(r.map);
  }
  let streak = 0, row = 0, last = null;
  for (const d of Object.keys(days).sort()) {
    const at = Date.UTC(...d.split("-").map((x, i) => Number(x) - (i === 1)));
    row = last != null && at - last === DAY ? row + 1 : 1;
    streak = Math.max(streak, row);
    last = at;
  }
  const top = [...maps].sort((a, b) => b[1] - a[1])[0], drops = [...first].map(([map, from]) => ({ map, from, to: best.get(`${map} main`) })).filter((x) => x.from - x.to > 5e-4).sort((a, b) => (b.from - b.to) / b.from - (a.from - a.to) / a.from);
  return { days, runs: count, maps: maps.size, ksf: there.length, played: Object.keys(days).length, streak, bests, firsts: firsts.size, most: top ? { map: top[0], runs: top[1] } : null, improved: drops[0] || null, month: count || there.length ? months.indexOf(Math.max(...months)) : null };
}
