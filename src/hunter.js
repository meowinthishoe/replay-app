// The bonus hunter (/surf?bonus-hunter): the stages and bonuses I haven't finished, on the ranked maps I have, and about what
// they'd give in momentum v2. (There a map's stages and bonuses only count once the map itself is finished.)
import { MM2_PARTS, trackPointsAt } from "./both.js";
import { rankAt } from "./level.js";
import { usualHere } from "./predict.js";
import { median } from "../site/public/surf-depth.js";

const SURF = 1, FEW = 50; // (on a leaderboard with fewer runs a group says little)
// a map's leaderboards as Momentum has them (/maps/<id>/leaderboardStats) → what's kept: [[kind (1: a stage, 2: a bonus), number,
// runs, tier, how many of them share the points]], the ranked ones (as the site's code counts them: every stage shares, only ranked bonuses do)
export function tracksOf(stats) {
  return [1, 2].flatMap((kind) => {
    const all = (stats || []).filter((x) => x?.leaderboard?.gamemode === SURF && x.leaderboard.style === 0 && x.leaderboard.trackType === kind), ranked = all.filter((x) => x.leaderboard.type === 0);
    return ranked.map((x) => [kind, x.leaderboard.trackNum, x.totalRuns ?? 0, x.leaderboard.tier ?? null, (kind === 1 ? all : ranked).length]);
  });
}

// maps: [{ id, map, tier, total: how many have finished it, tracks: tracksOf's }] · done: a Set of "id kind number"
// levels: my pbs (src/level.js onMomentum) → [{ map, kind, n, tier, total, rank: about, points: about, ease }]
export function prey(maps, done, levels) {
  const usual = new Map(), share = levels.length ? median(levels.map((r) => r.rank / r.total)) : 0.5;
  const level = (tier) => usual.get(tier) ?? usual.set(tier, { u: usualHere(levels, tier) }).get(tier);
  return maps.flatMap((m) => m.tracks.filter(([kind, n]) => !done.has(`${m.id} ${kind} ${n}`)).map(([kind, n, runs, own, of]) => {
    // (a bonus has a tier of its own, a stage has its map's)
    const tier = (kind === 2 ? own : null) ?? m.tier ?? 1, total = runs + 1, { u } = level(Math.floor(tier));
    const rank = u && total >= FEW ? rankAt(u.level, total) : Math.max(1, Math.ceil(share * total));
    // how easy: its tier, and how many of the ones who finished the map have done it
    const ease = Math.sqrt(Math.min(1, runs / Math.max(1, m.total || runs || 1))) / Math.max(1, tier);
    return { map: m.map, kind: kind === 1 ? "stage" : "bonus", n, tier, total: runs, rank, points: trackPointsAt(rank, total, tier, MM2_PARTS[kind] / Math.max(1, of)), ease };
  }));
}
export const ORDERS = {
  value: (a, b) => b.points * b.ease - a.points * a.ease, points: (a, b) => b.points - a.points, easy: (a, b) => b.ease - a.ease || b.points - a.points,
};
