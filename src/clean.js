// Making room: which of my replays in the game's folder nothing here needs any more. What stays: my fastest run on
// everything, the runs my best stages come from, the ones the practice list loops, ones with a note at a moment, and the
// newest few on every map. Only ever runs of mine, and src/main.js puts them in the recycle bin.
import { best } from "./best.js";
import { same } from "./library.js";

export const NEWEST = 5, DAYS = [30, 90, 365];
const DAY = 86400000;

// runs: src/library.js's, with their sizes · practice: the practice list · moments: notes in replays (src/moments.js)
// → { go: [run], bytes, all: { runs, bytes }, mine: { runs, bytes } }
export function sweep(runs, { days, practice = [], moments = [], now = Date.now() }) {
  const mine = runs.filter((r) => r.mine), keep = new Set(), sum = (list) => list.reduce((n, r) => n + (r.size || 0), 0);
  const groups = new Map();
  for (const r of mine) {
    const k = `${r.map} ${r.track} ${r.style || 0}`;
    groups.set(k, [...(groups.get(k) || []), r]);
  }
  for (const list of groups.values()) {
    keep.add([...list].sort((a, b) => a.time - b.time)[0].id);
    for (const r of [...list].sort((a, b) => (b.date || 0) - (a.date || 0)).slice(0, NEWEST)) keep.add(r.id);
  }
  const maps = new Map();
  for (const r of mine) if (!r.style) maps.set(r.map, [...(maps.get(r.map) || []), r]);
  for (const list of maps.values()) for (const row of best(list)?.rows || []) if (row.id) keep.add(row.id);
  for (const x of practice) keep.add(x.run);
  const go = mine.filter((r) => !keep.has(r.id) && r.date > 0 && now - r.date > days * DAY && !moments.some((m) => m.run && same({ ...m.run, map: m.map }, r)));
  return { go, bytes: sum(go), all: { runs: runs.length, bytes: sum(runs) }, mine: { runs: mine.length, bytes: sum(mine) } };
}
