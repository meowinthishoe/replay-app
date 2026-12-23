// Tonight, worked out from what's there: when the last session was, what was played in it, and what to play next.
const GAP = 3 * 3600000; // a longer break than this ends a session
export const secsOf = (time) => (typeof time === "number" ? time : typeof time === "string" && /^[\d:.]+$/.test(time) ? time.split(":").reduce((t, x) => t * 60 + Number(x), 0) : 0);

// runs: files of mine in the game's folder [{ map, time, date, track }] · pbs: [{ game, map, time, date, gain, … }]
// → { from, to, maps: [{ map, runs, pbs }], pbs, runs, points: { momentum, ksf } }, or null: nothing yet
export function session(runs, pbs, now = Date.now()) {
  const all = [...runs.map((r) => ({ r, at: r.date, from: r.date - r.time * 1000 })), ...pbs.map((p) => ({ p, at: p.date, from: p.date - secsOf(p.time) * 1000 }))]
    .filter((x) => x.at > 0 && x.at <= now + 60000).sort((a, b) => b.at - a.at);
  if (!all.length) return null;
  const mine = [all[0]];
  for (const x of all.slice(1)) {
    if (Math.min(...mine.map((m) => m.from)) - x.at > GAP) break;
    mine.push(x);
  }
  const maps = new Map(), of = (name) => maps.get(name) || maps.set(name, { map: name, runs: 0, pbs: 0 }).get(name);
  for (const { r, p } of mine) r ? of(r.map).runs++ : of(p.map.toLowerCase()).pbs++;
  const set = mine.filter((x) => x.p).map((x) => x.p);
  const points = (game) => {
    const gains = set.filter((p) => p.game === game && typeof p.gain === "number").map((p) => p.gain);
    return gains.length ? gains.reduce((a, b) => a + b, 0) : null;
  };
  return {
    from: Math.min(...mine.map((x) => x.from)), to: mine[0].at, runs: mine.filter((x) => x.r).length, pbs: set,
    maps: [...maps.values()].sort((a, b) => b.pbs - a.pbs || b.runs - a.runs), points: { momentum: points("momentum"), ksf: points("ksf") },
  };
}
export const isTonight = (s, now = Date.now()) => !!s && now - s.to < 12 * 3600000;
export function long(ms) {
  const m = Math.max(1, Math.round(ms / 60000));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}

// tonight's list: up to five maps, from goals that aren't done, maps with most stages done, ones closest to a better
// place and ones to play next. Each kind gets its turn; "another list" (turn: 1, 2, …) goes further down each
export function pick({ goals = [], almost = [], improve = [], next = [] }, turn = 0, most = 5) {
  const kinds = [goals, almost, improve, next].filter((l) => l.length), taken = new Set(), out = [];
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
