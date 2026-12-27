// How good I am on a map as one number, on Momentum Mod and ksf alike: 0 to 1 is the top 10, 1 to 2 is g1 (the best of it
// first), … 6 to 7 is g6, and from 7 on it's no group. From that: what I'm good at, what holds me back, and the old pbs I'd beat now
// (/surf?my-level), and the next times to go for on the second screen.
import { ends, groupAt, ksfPoints, pointsAt } from "./both.js";
import { median, secsOf } from "../site/public/surf-depth.js";

const DAY = 86400000, LAST = 0.999, FEW = 50; // (on a leaderboard with fewer runs a group says little)
const name = (l) => (l >= 7 ? "no group" : l < 1 ? "top 10" : `g${Math.floor(l)}`);
export const levelName = name;
// how far v is from a to b, on a scale where every doubling is as far
// edges: where the top 10 and each group end (a place, or seconds behind the record), from the best there can be
// v: where I am → the level. Past the last group it goes on in steps as wide as g6
const between = (a, b, v) => (b > a && a > 0 ? Math.log(v / a) / Math.log(b / a) : 0.5);
const inside = (f) => Math.min(LAST, Math.max(0, f));
function levelIn(edges, v) {
  const i = edges.slice(1).findIndex((end) => v <= end);
  return i >= 0 ? i + inside(between(edges[i], edges[i + 1], v)) : 7 + Math.min(2, Math.max(0, between(edges[7], (edges[7] * edges[7]) / edges[6], v)));
}
function valueIn(edges, level) {
  const i = Math.min(6, Math.floor(level)), a = edges[i];
  return a * (edges[i + 1] / a) ** (level < 7 ? Math.min(LAST, level - i) : level - 6);
}

// ── Momentum: from the place ──
const places = (total) => [1, 10, ...ends(total)];
export const levelAt = (rank, total) => (rank >= 1 && total >= FEW ? levelIn(places(total), rank) : null);
export const rankAt = (level, total) => Math.min(total, Math.max(1, Math.round(valueIn(places(total), level))));
// ── ksf: from my group, and where in it from the times (where its groups end is an estimate) ──
// m: a map of ?ksf-records= · site: the site's own groupEnd and groupEnds (surf-ksf.js) → seconds behind the record, or null
function gaps(m, { groupEnd, groupEnds }) {
  const secs = secsOf(m.time), all = groupEnds(m, secs, m.label || "");
  if (!all) return null;
  const g6 = groupEnd(m, 6, m.label === "no group" ? secs : 1e9), out = [m.r10, ...all, Math.max(g6, all[4], m.label === "g6" ? secs : 0)].map((t) => t - m.wr);
  return [out[0] / 10, ...out];
}
export function ksfLevel(m, site) {
  const secs = secsOf(m.time), rank = m.label === "wr" ? 1 : Number(/^rank (\d+)$/.exec(m.label || "")?.[1]) || null, g = m.label === "no group" ? 7 : Number(/^g([1-6])$/.exec(m.label || "")?.[1]);
  if (secs == null || !(m.fin >= FEW)) return null;
  if (rank) return inside(between(1, 10, rank));
  if (!g) return null;
  // (the group is ksf's own word, where in it isn't)
  const edges = gaps(m, site), level = edges && levelIn(edges, secs - m.wr);
  return level == null ? g + 0.5 : g === 7 ? Math.max(7, level) : Math.min(g + LAST, Math.max(g, level));
}
// the time that would be that good, or null: it can't be said
export function ksfTime(m, level, site) {
  const edges = gaps(m, site);
  return edges && level >= 1 ? m.wr + valueIn(edges, level) : null;
}

// ── my pbs, the same for both games ──
// → [{ map, tier, kind, secs, wr, date, level, … }]
export function onMomentum(mine, maps) {
  const kinds = new Map((maps || []).map((m) => [m.map.toLowerCase(), m.type]));
  return mine.filter((r) => r.map && r.time && r.status == null).map((r) => {
    const secs = secsOf(r.time), off = secsOf(r.wrDiff);
    return { map: r.map, id: r.mapID, tier: r.tier ?? null, kind: kinds.get(r.map.toLowerCase()) ?? null, secs, wr: r.rank === 1 ? secs : off == null ? null : secs - off, date: r.date || null, rank: r.rank, total: r.total, label: groupAt(r.rank, r.total), level: levelAt(r.rank, r.total) };
  }).filter((r) => r.level != null);
}
export const onKsf = (d, site) => d.maps.filter((m) => m.time).map((m) => ({ map: m.map, tier: m.tier ?? null, kind: m.linear ? "linear" : "staged", secs: secsOf(m.time), wr: m.wr || null, date: m.date || null, label: m.label === "rank 1" ? "wr" : m.label, level: ksfLevel(m, site), points: m.points ?? null, m })).filter((r) => r.level != null);

// what a pb would give if it was that good. sys: Momentum's points system, or none: ksf's points
const worth = (r, level, sys) => (sys ? pointsAt(rankAt(level, r.total), r.total, sys, r) : ksfPoints(level < 1 ? "top 10" : name(level)));
const now = (r, sys) => (sys ? pointsAt(r.rank, r.total, sys, r) : r.points ?? ksfPoints(r.label));

// ── what I'm good at ──
const LONG = [[60, "short maps", "the record is under a minute"], [120, "medium maps", "the record is one to two minutes"], [Infinity, "long maps", "the record is over two minutes"]];
const lengthOf = (r) => (r.wr > 0 ? LONG.find(([most]) => r.wr < most) : null);
const LEAST = 5, ENOUGH = 12, MUCH = 0.15, DROP = 0.75; // pbs to say something about a kind of map, and in all · levels apart that count, and between two tiers
// what my level usually is on a tier, as a line through all of them: harder maps are finished by better players
function line(rows) {
  const some = rows.filter((r) => r.tier != null), mid = (k) => some.reduce((s, r) => s + r[k], 0) / some.length, x = mid("tier"), y = mid("level");
  const wide = some.reduce((s, r) => s + (r.tier - x) ** 2, 0), slope = wide ? some.reduce((s, r) => s + (r.tier - x) * (r.level - y), 0) / wide : 0;
  return (tier) => (tier == null ? y : y + slope * (tier - x));
}
// → null: not enough maps yet, or { usual, groups: [{ title, items: [{ key, name, about, n, usual, off, much }] }], weak, strong, drop }
// off: how much better (less than 0) or worse I am there than usual on maps of the same tier (null for the tiers themselves:
// groups get lower with every tier, for everybody), much: more than chance · weak.cost: the points in it
// drop: { from, to }: the two tiers next to each other where my groups fall the most
export function strengths(rows, sys = null) {
  rows = rows.filter((r) => r.tier != null);
  if (rows.length < ENOUGH) return null;
  const usual = line(rows), left = rows.map((r) => r.level - usual(r.tier)), mid = median(left), noise = Math.sqrt(left.reduce((s, v) => s + v * v, 0) / left.length);
  const of = (key, title, about, list, tier = false) => {
    if (list.length < LEAST) return null;
    const level = median(list.map((r) => r.level)), off = tier ? null : median(list.map((r) => r.level - usual(r.tier))) - mid, much = !tier && Math.abs(off) >= Math.max(MUCH, (2 * noise) / Math.sqrt(list.length));
    const cost = much && off > 0 ? Math.round(list.reduce((s, r) => s + Math.max(0, worth(r, Math.max(0, r.level - off), sys) - now(r, sys)), 0)) : 0;
    return { key, name: title, about, n: list.length, level, usual: name(level), better: off > 0 ? name(Math.max(0, level - off)) : null, off, much, cost };
  };
  const tiers = [1, 2, 3, 4, 5, 6, 7, 8].map((t) => of(`t${t}`, `tier ${t}`, "", rows.filter((r) => r.tier === t), true)).filter(Boolean);
  const kinds = [
    { title: "kind of map", items: [of("linear", "linear maps", "one run from start to end", rows.filter((r) => r.kind === "linear")), of("staged", "staged maps", "split into stages", rows.filter((r) => r.kind === "staged"))] },
    { title: "how long", items: LONG.map(([most, title, about]) => of(title, title, about, rows.filter((r) => lengthOf(r)?.[0] === most))) },
  ].map((g) => ({ ...g, items: g.items.filter(Boolean) })).filter((g) => g.items.length > 1);
  const all = kinds.flatMap((g) => g.items).filter((x) => x.much), falls = tiers.slice(1).map((to, i) => ({ from: tiers[i], to })).filter((d) => d.to.level - d.from.level >= DROP);
  return {
    n: rows.length, usual: name(median(rows.map((r) => r.level))), groups: [...kinds, ...(tiers.length > 1 ? [{ title: "tier", items: tiers }] : [])],
    weak: all.filter((x) => x.off > 0).sort((a, b) => b.cost - a.cost || b.off - a.off)[0] || null,
    strong: all.filter((x) => x.off < 0).sort((a, b) => a.off - b.off)[0] || null,
    drop: falls.sort((a, b) => b.to.level - b.from.level - (a.to.level - a.from.level))[0] || null,
  };
}

// ── old pbs I'd beat now ──
const OLD = 60 * DAY, NEWEST = 10, NEAR = 5, BY = 0.3; // how old, how many new ones it goes by at least (on about that tier), and how much better I'd have to be
// → { rows: [{ …, to: the level I'm usually at now, gain, by: new pbs it goes by }], the most points first, news: how many new pbs there are }
export function oldPbs(rows, sys = null, at = Date.now()) {
  const dated = rows.filter((r) => r.date && r.tier != null).sort((a, b) => b.date - a.date), lately = dated.filter((r) => at - r.date < OLD).length;
  const news = dated.slice(0, Math.max(lately, NEWEST)), old = dated.slice(news.length).filter((r) => at - r.date >= OLD);
  if (news.length < NEWEST) return { rows: [], news: news.length };
  const usual = new Map(), usually = (tier) => {
    if (!usual.has(tier)) {
      // (the tier itself, or with the ones next to it when there's too little on it)
      const near = [0, 1].map((far) => news.filter((r) => Math.abs(r.tier - tier) <= far)).find((l) => l.length >= NEAR);
      usual.set(tier, near ? { to: median(near.map((r) => r.level)), by: near.length } : null);
    }
    return usual.get(tier);
  };
  const out = old.flatMap((r) => {
    const u = usually(r.tier);
    return u && r.level - u.to >= BY ? [{ ...r, ...u, gain: Math.max(0, worth(r, u.to, sys) - now(r, sys)) }] : [];
  });
  return { rows: out.sort((a, b) => b.gain - a.gain || b.level - b.to - (a.level - a.to)), news: news.length };
}

// ── the next times to go for on a map ── (d: an answer of ?groups=, mine: { secs, label } or null: not finished)
// → [{ name, at, gap, about }]: the next group (or the record, from the top 10) and the top 10. Without a time: the top 10 and the record
export function targets(game, d, mine, site = {}) {
  const k = d?.ksf, m = d?.momentum;
  let rows = [];
  if (game === "ksf" && k?.wr > 0) {
    const secs = mine?.secs ?? null, all = secs == null ? [] : site.groupEnds(k, secs, mine.label || "") || [];
    rows = [{ name: "the wr", at: k.wr }, ...(k.r10 > 0 ? [{ name: "top 10", at: k.r10 }] : []), ...all.map((at, i) => ({ name: `g${i + 1}`, at, about: true }))];
    // (g6 only from under it: nothing else says where it ends)
    if (mine?.label === "no group") rows.push({ name: "g6", at: site.groupEnd(k, 6, secs), about: true });
    const g = Number(/^g([1-6])$/.exec(mine?.label || "")?.[1]);
    if (g) rows = rows.slice(0, g + 1); // (the group I'm in, and the ones under it, are no target)
  } else if (game === "momentum") rows = (m?.rows || []).map((r) => ({ name: r.label === "wr" ? "the wr" : r.label, at: r.time }));
  rows = rows.filter((r) => r.at > 0);
  if (!mine) return rows.filter((r) => ["the wr", "top 10"].includes(r.name)).reverse().map((r) => ({ name: r.name, at: r.at, gap: null, about: false }));
  const ahead = rows.filter((r) => r.at < mine.secs - 5e-4), next = ahead.at(-1), top = ahead.find((r) => r.name === "top 10");
  return [next, top !== next && top].filter(Boolean).map((r) => ({ name: r.name, at: r.at, gap: mine.secs - r.at, about: !!r.about }));
}

// ── the times at the places I'd have ──
// Momentum answers so many questions a minute, so they come in bit by bit: rows get theirs as `aim` (null: nobody is at that
// place), and each() is called whenever some did. ask(rows) → a time, null, "late" or "failed" for each. → how many are left:
// it stops after `limit`, a bit more than one of Momentum's minutes
export async function lookUp(rows, ask, { each = () => {}, limit = 75000, pause = (ms) => new Promise((ok) => setTimeout(ok, ms)), now = Date.now } = {}) {
  const until = now() + limit, tries = new Map(), left = () => rows.filter((r) => r.aim === undefined);
  while (left().length && now() < until) {
    const some = left().filter((r) => (tries.get(r) || 0) < 3);
    if (!some.length) break;
    const times = await ask(some);
    some.forEach((r, i) => {
      if (times[i] === "failed") tries.set(r, (tries.get(r) || 0) + 1);
      else if (times[i] !== "late") r.aim = times[i] ?? null;
    });
    each();
    if (left().length) await pause(1500);
  }
  return left().length;
}
