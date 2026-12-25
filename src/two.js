// Tonight for two: maps for me and somebody I follow. Ones neither of us has finished, no harder than what the one of us
// with fewer hard maps has done, and ones we've both finished where our times are close.
const DONE = 5, CLOSE = 0.05, SHOWN = 20; // maps finished in a tier before it's one of somebody's · how far apart is still close, for how long the map is
const low = (map) => map.toLowerCase();
// the hardest tier somebody has finished a few maps in
export const tierOf = (all, done) => {
  const n = new Map();
  for (const m of all) if (m.tier != null && done.has(low(m.map))) n.set(m.tier, (n.get(m.tier) || 0) + 1);
  return Math.max(1, ...[...n].filter(([, k]) => k >= DONE).map(([tier]) => tier));
};
// all: every map there [{ map, tier, finishers }] · me, them: Sets of the maps we've finished · both: the maps we both have
// [{ map, tier, me: my time in seconds, diff: how far they're ahead }] · only: a Set of maps to pick from, or null
// → { next, improve } as src/session.js pick() takes them
export function forTwo({ all, me, them, both }, { name, game, only = null }) {
  const wanted = (m) => !only || only.has(low(m.map)), tier = (t) => (t == null ? "" : ` · t${t}`), most = Math.min(tierOf(all, me), tierOf(all, them)), over = (m) => Math.max(0, m.tier - most);
  return {
    next: all.filter((m) => m.tier != null && wanted(m) && !me.has(low(m.map)) && !them.has(low(m.map)) && (only || over(m) <= 1)).sort((a, b) => over(a) - over(b) || (b.finishers || 0) - (a.finishers || 0)).slice(0, SHOWN)
      .map((m) => ({ map: m.map, game, why: `neither you nor ${name} has finished it${tier(m.tier)}` })),
    improve: both.filter((m) => m.me > 0 && wanted(m) && Math.abs(m.diff) / m.me <= CLOSE).sort((a, b) => Math.abs(a.diff) / a.me - Math.abs(b.diff) / b.me).slice(0, SHOWN)
      .map((m) => ({ map: m.map, game, why: `${Math.abs(m.diff) < 5e-4 ? `you and ${name} have the same time` : m.diff > 0 ? `${name} is ${m.diff.toFixed(3)} s ahead of you` : `you're ${(-m.diff).toFixed(3)} s ahead of ${name}`}${tier(m.tier)}` })),
  };
}
