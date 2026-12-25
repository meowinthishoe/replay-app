// A warm-up for the start of a session: short maps I know well, then a few stages of the practice list.
const KNOWN = 3, SHORT = 100, MAPS = 2, STAGES = 3, FROM = 12; // full runs before I know a map · seconds · how many of each · picked out of this many
const middle = (list) => [...list].sort((a, b) => a - b)[(list.length - 1) >> 1];

// runs: mine [{ map, track, time, date }] · practice: the practice list · turn: 0, 1, …: another one each time
// → { maps: [{ map, usual, best, runs }], stages: [{ map, label, goal }], secs: about how long it takes }
export function warmUp(runs, practice, turn = 0) {
  const known = [...Map.groupBy(runs.filter((r) => r.map && r.track === "main"), (r) => r.map)].filter(([, all]) => all.length >= KNOWN)
    .map(([map, all]) => ({ map, usual: middle(all.map((r) => r.time)), best: Math.min(...all.map((r) => r.time)), runs: all.length }))
    .filter((m) => m.usual <= SHORT).sort((a, b) => b.runs - a.runs || (a.map < b.map ? -1 : 1)).slice(0, FROM);
  const todo = practice.filter((x) => !x.done), some = (list, n) => Array.from({ length: Math.min(n, list.length) }, (_, i) => list[(turn * n + i) % list.length]);
  const stages = some(todo, STAGES).map(({ map, label, goal }) => ({ map, label, goal }));
  // (without a practice list: a map more. The calmest first)
  const maps = some(known, stages.length ? MAPS : MAPS + 1).sort((a, b) => a.usual - b.usual);
  return { maps, stages, secs: maps.reduce((t, m) => t + m.usual, 0) + stages.reduce((t, x) => t + x.goal * 3, 0) };
}
