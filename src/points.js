// The points plan (/surf?points-plan): the fewest maps that are likely to bring in as many points as wanted, on Momentum
// Mod or ksf. What each map would give comes from the site's own code: Momentum's recommendations, and ksf's records.

import { pointsAt } from "./both.js";

// how far a plan may go: percent off a pb, tiers over my level, and how good a run on a new map is for me: one like half of
// my pbs (how I usually place), the best quarter of them, or the best tenth
export const EFFORTS = { easy: { cut: 1, up: 0, best: 0.5 }, normal: { cut: 2, up: 0, best: 0.25 }, push: { cut: 5, up: 1, best: 0.1 } };
const RUN = { easy: "you'd likely", normal: "with a good run you'd", push: "with a great run you'd" };
const MOST = 60;
// (ksf's own, as the site has them)
const GROUP = { g1: 250, g2: 150, g3: 80, g4: 40, g5: 20, g6: 10 }, BONUS = { Y: 2000, X: 700, S: 250, A: 100, B: 50, C: 25, D: 12, E: 5, F: 2 };
const secs = (v) => (v < 0.0015 ? "a hair" : `${v.toFixed(v < 10 ? 3 : 1)} s`);

// the place on a new map when it goes as well as my best pbs on maps like it (best: how many of them, 0.5: half), never
// worse than usual, or usual when there's too little to go by. The top 10 isn't something to count on: #11 at best, as the site has it
// pbs: my maps on Momentum (?all=1) · likely: { rank, total } from the site: how I usually place
const ENOUGH = 5, FEW = 50; // (pbs, and runs on a leaderboard: with fewer a place says little)
export function goodPlace(pbs, tier, { rank, total }, best) {
  for (const spread of best < 0.5 ? [0, 1, 2] : []) {
    const all = pbs.filter((r) => r.rank && r.total >= FEW && r.tier != null && Math.abs(r.tier - tier) <= spread).map((r) => r.rank / r.total).sort((a, b) => a - b);
    if (all.length >= ENOUGH) return Math.min(rank, Math.max(11, Math.round(all[Math.floor(all.length * best)] * total)));
  }
  return rank;
}
// every way to more points on Momentum. rec: ?recommend= · climb: ?recommend=&mm=1, or &mm=2 for momentum v2 (momentum's own points only)
// pbs: my maps there (?all=1) · sys: the points system → [{ key, map, tier, gain, hard: how hard (percent off my pb, or about that), kind, why, see }]
export function onMomentum(rec, climb, sys, effort, pbs = []) {
  const { cut, up, best } = EFFORTS[effort], out = [], level = rec?.skill?.level ?? 1;
  if (/^mm/.test(sys)) {
    for (const m of climb?.climb || []) {
      // (the most it gives within the effort)
      const s = (m.steps || []).filter((x) => x && x.cut <= cut && x.gain > 0).sort((a, b) => b.gain - a.gain || a.cut - b.cut)[0];
      if (s) out.push({ map: m.map, tier: m.tier, gain: s.gain, hard: s.cut, kind: "climb", why: `${secs(s.gap)} faster is #${s.rank.toLocaleString("en-US")}, from #${m.rank.toLocaleString("en-US")}`, see: s.byID == null ? null : { name: `#${s.rank.toLocaleString("en-US")}`, user: s.byID } });
    }
  } else {
    for (const m of rec?.improve || []) {
      const gain = m.gainBy?.[sys] ?? 0;
      if (gain > 0 && m.gapPct != null && m.gapPct <= cut) out.push({ map: m.map, tier: m.tier, gain, hard: m.gapPct, kind: "climb", why: `${secs(m.gap)} faster is ${m.target?.label || "a better place"}`, see: m.target?.byID == null ? null : { name: m.target.label, user: m.target.byID } });
    }
  }
  const fresh = [...(rec?.mmNew?.level || []), ...(rec?.mmNew?.harder || []), ...(rec?.mmNew?.beta || []), ...(rec?.mm2New?.level || []), ...(rec?.mm2New?.harder || []), ...(rec?.next?.level || []), ...(rec?.next?.easier || []), ...(rec?.next?.harder || [])];
  for (const m of fresh) {
    const over = Math.max(0, m.tier - level), usual = m.likely?.rank, total = m.likely?.total, rank = usual && total ? goodPlace(pbs, m.tier, m.likely, best) : usual;
    const gain = Math.round((m.pointsBy?.[sys] ?? 0) + (rank < usual ? Math.max(0, pointsAt(rank, total, sys, m) - pointsAt(usual, total, sys, m)) : 0));
    // (momentum v1's points don't go by the tier: a map under my level is less work for the same)
    if (gain > 0 && over <= up) out.push({ map: m.map, tier: m.tier, gain, about: true, hard: 0.8 + over * 3 - Math.min(0.4, 0.2 * Math.max(0, level - m.tier)), kind: "new", why: `not finished yet${rank ? `, ${RUN[effort]} be around #${rank.toLocaleString("en-US")}` : ""}${m.status === "beta" ? " (beta map)" : ""}`, see: { name: "wr", wr: true } });
  }
  return only(out);
}

// the group I usually get on a tier (and the ones next to it), for maps I haven't finished. best: as good as this many of my pbs
export function usualGroup(maps, tier, best = 0.5) {
  for (const spread of [0, 1, 2]) {
    const all = maps.filter((m) => m.time && m.tier != null && Math.abs(m.tier - tier) <= spread).map((m) => (/^rank/.test(m.label || "") || m.label === "wr" ? 1 : Number(/^g([1-6])$/.exec(m.label || "")?.[1]) || 7)).sort((a, b) => a - b);
    if (all.length >= 3) return all[Math.floor(all.length * best)];
  }
  return 6;
}
// the same on ksf. d: ?ksf-records= ({ maps, finish }) · the site's own: surf-ksf.js and surf-depth.js
export function onKsf(d, effort, { levelOf, recommend, stagesLeft }) {
  const { cut, up, best } = EFFORTS[effort], rec = recommend(d), level = levelOf(d.maps), out = [];
  for (const u of [...rec.top, ...rec.groups, ...rec.wr]) if (u.gain > 0 && u.pct <= cut) out.push({ map: u.r.map, tier: u.r.tier, gain: u.gain, hard: u.pct, about: u.about, kind: "climb", why: `${u.about ? "about " : ""}${secs(u.gap)} faster is ${u.to === "wr" ? "the wr" : u.to}, from ${u.r.label}` });
  for (const m of d.maps) {
    if (!m.time && m.tier != null && m.tier - level <= up) {
      const g = usualGroup(d.maps, m.tier, best), gain = (d.finish?.[m.tier] || 0) + (GROUP[`g${g}`] || 0), some = m.stages.includes(1), over = Math.max(0, m.tier - level);
      if (gain > 0) out.push({ map: m.map, tier: m.tier, gain, about: true, hard: (some ? 0.5 : 0.8) + over * 3 - Math.min(0.4, 0.2 * Math.max(0, level - m.tier)), kind: "new", why: `${some ? (stagesLeft(m) ? `almost finished, ${stagesLeft(m)} stage${stagesLeft(m) === 1 ? "" : "s"} left` : "only a full run left") : "not finished yet"}${g < 7 ? `, ${RUN[effort]} get g${g}` : ""}` });
    }
    // (once its map is finished)
    if (m.time) for (const [num, tier, done, letter] of m.bonus) if (!done && tier != null && tier - level <= up && BONUS[letter]) out.push({ map: m.map, tier, bonus: num, gain: BONUS[letter], hard: 0.7 + Math.max(0, tier - level) * 3, kind: "bonus", why: `bonus ${num} isn't done yet (t${tier})` });
  }
  return only(out);
}
// one way for each map (or bonus): the one that gives the most
function only(all) {
  const best = new Map();
  for (const x of all) {
    const key = `${x.map}${x.bonus ? ` b${x.bonus}` : ""}`;
    if (!(best.get(key)?.gain >= x.gain)) best.set(key, { key, ...x });
  }
  return [...best.values()];
}
// with the maps where the other game has my better time (src/both.js). What that time gives says more than a guess about a
// map I haven't finished here; a place to climb to stays when it gives more
export function withOther(all, other) {
  const best = new Map(all.map((x) => [x.key, x]));
  for (const x of other) if (x.gain > 0 && !(best.get(x.key)?.kind === "climb" && best.get(x.key).gain > x.gain)) best.set(x.key, x);
  return [...best.values()];
}

// the plan: as few of them as it takes to get `want` points, and of those the easiest. skip: keys that aren't wanted
// → { items (the most points first), sum, enough, left: how many more there are }
export function plan(all, want, skip = new Set()) {
  const there = all.filter((x) => !skip.has(x.key)).sort((a, b) => b.gain - a.gain || a.hard - b.hard), items = [];
  let sum = 0;
  for (const x of there) {
    if (sum >= want || items.length >= MOST) break;
    items.push(x);
    sum += x.gain;
  }
  // (the hardest first: is there an easier one that still gets there?)
  if (sum >= want) for (const x of [...items].sort((a, b) => b.hard - a.hard)) {
    const other = there.filter((y) => !items.includes(y) && y.hard < x.hard - 0.05 && sum - x.gain + y.gain >= want).sort((a, b) => a.hard - b.hard || b.gain - a.gain)[0];
    if (!other) continue;
    items[items.indexOf(x)] = other;
    sum += other.gain - x.gain;
  }
  return { items: items.sort((a, b) => b.gain - a.gain), sum, enough: sum >= want, left: there.length - items.length };
}
