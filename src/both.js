// My times on Momentum Mod and ksf next to each other: most maps are on both, and the same run is worth points on each. So
// a map where the other game has my better time (or my only one) is one to play here. The pairs are made and the places
// looked up in the stats process (src/worker.js), the points plan and tonight add what they'd be worth.
import { toKsf } from "../site/public/port/map-names.js";
import { secsOf } from "../site/public/surf-depth.js";
import { clock } from "./clock.js";

const PAGE = 100; // runs of a leaderboard at a time
const ALIKE = 0.15; // the records are this close when it's the same map with the same start and end (mostly within 0.03)
const HAIR = 5e-4;
const low = (v) => String(v || "").toLowerCase();

// mine: my maps on Momentum (?all=1) · maps: every map there (?maps=1) or null · ksf: ?ksf-records='s maps
// → [{ map, ksf: its name there, id, tier, on: { momentum, ksf: my times in seconds, or null }, rank, total, label: my place on
// ksf, finishers, guess: the time I'd likely get on the game I haven't finished it on, good: { normal, push }: on ksf, with a good or
// a great run (as src/points.js has them) }], the maps on both games that I've
// finished on at least one
export function pairs(mine, maps, ksf) {
  const there = byName(ksf), here = new Map((maps || []).map((m) => [low(m.map), m])), out = [];
  const pbs = new Map(mine.filter((r) => r.map && r.time).map((r) => [low(r.map), r]));
  for (const name of new Set([...here.keys(), ...pbs.keys()])) {
    const k = onKsf(there, name), r = pbs.get(name), m = here.get(name), momentum = secsOf(r?.time), secs = secsOf(k?.time);
    if (!k || (momentum == null && secs == null)) continue;
    // (finished, but without the time yet: it isn't one I've only finished on ksf)
    if (!r && m?.done) continue;
    // (faster than ksf's record by that much isn't the same map either)
    const off = secsOf(r?.wrDiff), wr = r?.rank === 1 ? momentum : momentum != null && off != null ? momentum - off : null;
    if (!alike(wr, k.wr) || (momentum != null && momentum < k.wr * (1 - ALIKE))) continue;
    out.push({ map: r?.map || m.map, ksf: k.map, id: r?.mapID ?? m?.id ?? null, tier: r?.tier ?? m?.tier ?? null, status: r ? r.status ?? null : m.beta ? "beta" : m.ranked === false ? "unranked" : null, on: { momentum, ksf: secs }, rank: r?.rank ?? null, total: r?.total ?? null, label: k.label ?? null, wr: k.wr ?? null, finishers: r?.total ?? m?.finishers ?? null });
  }
  // (how much slower I usually am on the one than on the other)
  const rates = out.filter((r) => r.on.momentum != null && r.on.ksf != null).map((r) => r.on.ksf / r.on.momentum), rate = usually(rates), normal = usually(rates, 0.25), push = usually(rates, 0.1);
  for (const r of out) {
    const { momentum, ksf: secs } = r.on, there = momentum ?? secs;
    if (momentum == null || secs == null) r.guess = Math.max(secs == null ? there * rate : there / rate, Math.min(there, r.wr || 0));
    if (secs == null) r.good = { normal: Math.max(there * normal, Math.min(there, r.wr || 0)), push: Math.max(there * push, Math.min(there, r.wr || 0)) };
  }
  return out;
}
export const byName = (ksf) => new Map(ksf.map((m) => [low(m.map), m]));
export const onKsf = (there, map) => there.get(toKsf(map)) || there.get(low(map)) || null;
// the middle one of these: with a few maps on both games it says more than taking the same time (half the guesses are within
// 5% then, instead of 8%). best: the one with this many of them under it, for a run that goes better than usual
function usually(rates, best = 0.5) {
  const all = rates.sort((a, b) => a - b);
  return all.length < 5 ? 1 : Math.min(1.3, Math.max(0.77, all[Math.floor(all.length * best)]));
}
// the time to go for here: the one I have there, or the guess when I haven't finished it here yet
export const aim = (r, other) => (r.on[other === "ksf" ? "momentum" : "ksf"] == null ? r.guess : r.on[other]);
// (one that isn't known doesn't say they're different)
export const alike = (a, b) => !(a > 0) || !(b > 0) || Math.abs(a / b - 1) <= ALIKE;
// is my time on the other game the better one, or the only one?
export function betterOn(r, other) {
  const there = r.on[other], here = r.on[other === "ksf" ? "momentum" : "ksf"];
  return there != null && (here == null || here - there > HAIR);
}

// the place a time would get. page(n): the n-th hundred runs of the leaderboard → { total, times }
// mine: the place of a slower time, which it's looked for from there up (a bit faster is usually a bit further up)
// → { rank, total, wr }
export async function placeFor(secs, page, mine = null) {
  const first = await page(0), { total } = first, wr = first.times[0] ?? null, last = Math.max(0, Math.ceil(total / PAGE) - 1);
  const ahead = (p) => p.times.filter((t) => t <= secs).length;
  // (from..to: the hundreds it can still be in · up: how many hundreds are skipped next, 0 once it's between two of them)
  let up = mine == null ? 0 : 1, near = up > 0;
  for (let from = 0, to = mine == null ? last : Math.min(last, Math.floor((mine - 1) / PAGE)), n = 0, p = first; ; p = await page(n)) {
    const some = ahead(p);
    if (some === p.times.length && n < to) {
      from = n + 1;
      if (p !== first) up = 0;
    } else if (some || n === from) return { rank: n * PAGE + some + 1, total, wr };
    else to = n - 1;
    n = up ? Math.max(from, to - (near ? 0 : up)) : (from + to) >> 1;
    if (up && !near) up *= 2;
    near = false;
  }
}

// about which share of Momentum's players is ahead of somebody with this place on ksf: which maps are worth looking up
const SHARE = { g1: 0.015, g2: 0.03, g3: 0.07, g4: 0.15, g5: 0.32, g6: 0.6 };
export function roughPlace(r) {
  const total = (r.finishers || 0) + (r.on.momentum == null ? 1 : 0), top = r.label === "wr" ? 1 : Number(/^rank (\d+)$/.exec(r.label || "")?.[1]);
  return { rank: Math.max(1, Math.min(r.rank ?? Infinity, total || 1, top || Math.max(11, Math.round((SHARE[r.label] ?? 0.8) * total)))), total: Math.max(1, total) };
}

// ── what a place on Momentum gives, in each points system (the site's own rules: site/lib, which doesn't hand them out) ──
const TOP = [1e4, 7e3, 5e3, 3700, 3e3, 2400, 1900, 1500, 1200, 1e3], GROUP = [250, 150, 80, 40, 20, 10];
const TOP1 = [1.1938, 0.8939, 0.7337, 0.6057, 0.5034, 0.4218, 0.3558, 0.3038, 0.2618, 0.2278], GROUP1 = [0.0938, 0.06468, 0.03664, 0.0175, 72e-4, 259e-5];
const RECORD1 = 2405; // (ksf v1 goes by what each map's record gives: the middle one, most are within a tenth of it)
const MM = { wr: 3e3, top10: [1, 0.75, 0.68, 0.61, 0.57, 0.53, 0.505, 0.48, 0.455, 0.43], a: 5e4, b: 49, scale: [1, 1.5, 2, 2.5], exp: [0.5, 0.56, 0.62, 0.68], min: [10, 45, 125, 250], pct: [0.2, 0.13, 0.07, 0.03] };
// Momentum's new rank points (momentum v2), from https://github.com/momentum-mod/website/pull/1520 as of 2026-12-04 (their
// RANK_POINTS_VERSION 3). Not in the game yet, and the numbers can still change: the site's lib/surf-points.js has it written
// out, and has to change with this
const MM2 = { b: 1.293, alpha: 0.34, gamma: 0.5, m: 0.1, p: 264.45 };
// how much of a map's points all of its stages (1), or its ranked bonuses (2), have together
export const MM2_PARTS = { 1: 0.5, 2: 0.25 };
// a place in momentum v2, on a map or (weight: its share) a stage or bonus of it
export function trackPointsAt(rank, total, tier, weight = 1) {
  const n = Math.max(total || rank, rank), t = MM2.p * MM2.b ** (Math.max(1, Number(tier) || 1) - 1), last = n ** -MM2.gamma;
  return Math.max(1, Math.round(t * n ** MM2.alpha * (n <= 1 ? 1 : (rank ** -MM2.gamma - last) / (1 - last)) * weight + MM2.m * t * weight));
}
// the last place of g1 to g6
export function ends(total) {
  const x = Math.max(0, Math.floor(total)), g1 = Math.max(15, Math.floor((x * 2) / 100) + 10), last = Math.min(x, Math.max(Math.round((x * 67) / 100), 100));
  const end = Math.max(g1, Math.min(Math.max((x * 67) / 100, 100), last)), out = [];
  for (let i = 0, prev = 10; i < 6; i++) out.push((prev = Math.max(prev, Math.min(last, Math.max(Math.round(g1 * (end / g1) ** (i / 5)), prev + 5)))));
  return out;
}
export function groupAt(rank, total) {
  if (rank <= 10) return rank === 1 ? "wr" : "top 10";
  const g = ends(Math.max(total || 0, rank)).findIndex((end) => rank <= end) + 1;
  return g ? `g${g}` : "no group";
}
// how many places are left until it's the next group down, or null: not in a group (the top 10 has a page of its own)
export function roomIn(rank, total) {
  if (!(rank > 10) || !(total >= rank)) return null;
  const end = ends(total).find((e) => rank <= e);
  return end == null ? null : { end, room: end - rank };
}
// of: { tier, status } of the map, which momentum v2 goes by. There it's with the points for finishing the map
export function pointsAt(rank, total, sys, of = {}) {
  if (!(rank >= 1)) return 0;
  if (sys === "mm2") {
    if (of.status) return 0; // (beta and unranked maps don't count)
    return trackPointsAt(rank, total, of.tier);
  }
  if (sys === "mm") {
    const formula = Math.ceil(MM.a / (rank + MM.b)), n = Math.max(total || rank, rank);
    if (rank <= 10) return formula + Math.ceil(MM.top10[rank - 1] * MM.wr);
    for (let i = 0, from = 11; i < 4; i++) {
      from += Math.max(MM.scale[i] * n ** MM.exp[i], MM.min[i]);
      if (rank < from) return formula + Math.ceil(MM.wr * MM.pct[i]);
    }
    return formula;
  }
  const g = rank <= 10 ? -1 : ends(Math.max(total || 0, rank)).findIndex((end) => rank <= end);
  if (sys === "ksf1") return Math.round(RECORD1 * (rank <= 10 ? TOP1[rank - 1] : GROUP1[g] || 0));
  return rank <= 10 ? TOP[rank - 1] : GROUP[g] || 0;
}

// (what finishing a map gives in ksf's systems is on top of its place's points: Momentum's own have it in them, or don't have any)
export const finishOnTop = (sys) => !/^mm/.test(sys);

// ── what my time on the other game would bring here ──
export const around = (t) => (t >= 59.95 ? `${Math.floor(Math.round(t * 10) / 600)}:${((Math.round(t * 10) % 600) / 10).toFixed(1).padStart(4, "0")}` : t.toFixed(1)); // (a guess: no more than tenths)
const apart = (d) => (d < 60 ? `${d.toFixed(3)} s` : `${clock(d)} min`);
const why = (here, there, to, name, place, from, run = "a guess for here is") => (here == null ? `${clock(there)} on ${name}, so ${run} ${around(to)}${place ? `: ${place}` : ""}` : `${clock(here)} here, ${clock(there)} on ${name}: ${apart(here - there)} faster${place ? `. that time is ${place}${from ? `, from ${from}` : ""}` : ""}`);
const HARD = 0.3; // (percent, about: it's a time I've done already)
const most = (a, b) => b.gain - a.gain || b.share - a.share;
const share = (here, there) => (here == null ? 0 : (here - there) / here);

// on Momentum, with my ksf times. rows: pairs() with would: { rank, total, about: not looked up }, me: my place there now
// finish: { tier: points } for finishing a map · → as onMomentum in src/points.js, also ones that give nothing (gain 0)
export function fromKsf(rows, sys, finish = {}) {
  return rows.filter((r) => r.would && betterOn(r, "ksf")).map((r) => {
    const { momentum: here, ksf: there } = r.on, { rank, total, about } = r.would, now = here == null ? 0 : r.rank == null ? null : pointsAt(r.rank, r.total, sys, r);
    const gain = now == null ? 0 : Math.max(0, pointsAt(rank, total, sys, r) - now + (here == null && finishOnTop(sys) ? finish[r.tier] || 0 : 0)), n = (v, of) => `#${v.toLocaleString("en-US")} (${groupAt(v, of)})`, to = aim(r, "ksf"), place = `${about ? "roughly" : "about"} ${n(rank, total)}`;
    return { key: r.map, map: r.map, tier: r.tier, gain, unknown: now == null, about: true, hard: HARD, share: share(here, there), kind: "other", fresh: here == null, aim: to, place, why: why(here, there, to, "ksf", place, r.rank > rank && n(r.rank, r.total)), see: null };
  }).sort(most);
}
// the place a time would get on ksf: "wr", "top 10", about which group, "past g5" (where g6 ends isn't known), or null: it can't be said
// m: a map of ?ksf-records= · the site's own: surf-ksf.js (ksf doesn't say where its groups end)
export function ksfPlace(m, secs, { groupEnd, groupEnds }) {
  const here = secsOf(m.time);
  if (m.wr > 0 && secs < m.wr) return "wr";
  if (m.r10 > 0 && secs <= m.r10) return "top 10";
  const all = groupEnds(m, here, m.label || ""), g = all ? all.findIndex((end) => secs <= end) + 1 : 0;
  if (g || !all) return g ? `g${g}` : null;
  return here != null && ((m.label === "g6" && secs <= here) || (m.label === "no group" && secs <= groupEnd(m, 6, here))) ? "g6" : "past g5";
}
// my Momentum times with the place each would get on ksf, for ksf's servers. rows: pairs() · d: ?ksf-records= · site: as in ksfPlace
// → [{ map: its name there, tier, secs, place: "the wr", "top 10", "about g4", "g6 or lower", or null: it can't be said, done: on ksf too }],
// the easiest tier first, and in it the best place
const SAID = { wr: "the wr", "top 10": "top 10", "past g5": "g6 or lower" }, ORDER = ["wr", "top 10", "g1", "g2", "g3", "g4", "g5", "g6", "past g5", null];
export function placesThere(rows, d, site) {
  const of = new Map(d.maps.map((m) => [m.map, m]));
  return rows.filter((r) => r.on.momentum != null && of.has(r.ksf)).map((r) => {
    const m = of.get(r.ksf), to = ksfPlace(m, r.on.momentum, site);
    return { map: m.map, tier: m.tier ?? null, secs: r.on.momentum, place: to && (SAID[to] || `about ${to}`), done: r.on.ksf != null, nth: ORDER.indexOf(to) };
  }).sort((a, b) => (a.tier ?? 99) - (b.tier ?? 99) || a.nth - b.nth || (a.map < b.map ? -1 : 1)).map(({ nth, ...x }) => x);
}
// what a place gives on ksf ("wr", "top 10": the least it gives, "rank 4", "g3")
export const ksfPoints = (label) => (label === "wr" ? TOP[0] : label === "top 10" ? TOP[9] : /^rank/.test(label || "") ? TOP[Number(label.slice(5)) - 1] : GROUP[Number(/^g([1-6])$/.exec(label || "")?.[1]) - 1]) || 0;
// on ksf, with my Momentum times. d: ?ksf-records= · effort: how good a run on a map I haven't finished there is (src/points.js)
const RUN = { normal: "a good run here is about", push: "a great run here is about" };
export function fromMomentum(rows, d, site, effort = "easy") {
  const of = new Map(d.maps.map((m) => [m.map, m]));
  return rows.filter((r) => betterOn(r, "momentum") && of.has(r.ksf)).map((r) => {
    const m = of.get(r.ksf), { momentum: there, ksf: here } = r.on, secs = (here == null && r.good?.[effort]) || aim(r, "momentum"), to = ksfPlace(m, secs, site);
    // (never a worse place than the one I have with a slower time)
    const now = here == null ? 0 : m.points ?? ksfPoints(m.label), then = Math.max(now, ksfPoints(to)), better = then > now;
    const place = better ? `about ${to === "wr" || to === "top 10" ? `the ${to}` : to}` : here == null ? "points for finishing it" : "";
    return { key: m.map, map: m.map, tier: m.tier, gain: then - now + (here == null ? d.finish?.[m.tier] || 0 : 0), about: true, hard: HARD, share: share(here, there), kind: "other", fresh: here == null, aim: secs, place, why: why(here, there, secs, "momentum mod", place, better && here != null ? m.label : "", RUN[effort]) };
  }).sort(most);
}
