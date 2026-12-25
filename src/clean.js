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
  for (const list of Map.groupBy(mine, (r) => `${r.map} ${r.track} ${r.style || 0}`).values()) {
    keep.add([...list].sort((a, b) => a.time - b.time)[0].id);
    // (a run can be in two files, one in each of the game's folders: that's one of them)
    const newest = [];
    for (const r of [...list].sort((a, b) => (b.date || 0) - (a.date || 0))) {
      if (!newest.some((x) => same(x, r)) && newest.push(r) > NEWEST) break;
      keep.add(r.id);
    }
  }
  for (const list of Map.groupBy(mine.filter((r) => !r.style), (r) => r.map).values()) for (const row of best(list)?.rows || []) if (row.id) keep.add(row.id);
  for (const x of practice) keep.add(x.run);
  const go = mine.filter((r) => !keep.has(r.id) && r.date > 0 && now - r.date > days * DAY && !moments.some((m) => m.run && same({ ...m.run, map: m.map }, r)));
  return { go, bytes: sum(go), all: { runs: runs.length, bytes: sum(runs) }, mine: { runs: mine.length, bytes: sum(mine) } };
}
