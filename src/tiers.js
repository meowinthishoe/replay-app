// The tier planner: how far I am in every tier, and what's left in it, the easiest first.
// maps: [{ map, tier, done, finishers, rating? }] (rating: ksf's own, finer than its tiers, and one without it goes last; else the more people finished it, the easier)
export function tiers(maps) {
  const all = Map.groupBy(maps.filter((m) => m.tier >= 1), (m) => Math.floor(m.tier));
  return [...all].sort(([a], [b]) => a - b).map(([tier, list]) => {
    const left = list.filter((m) => !m.done).sort((a, b) => (a.rating || Infinity) - (b.rating || Infinity) || (b.finishers || 0) - (a.finishers || 0) || (a.map < b.map ? -1 : 1));
    return { tier, total: list.length, done: list.length - left.length, left };
  });
}
// the tier to go on with: the lowest that isn't done
export const nextTier = (list) => list.find((t) => t.left.length)?.tier ?? null;
