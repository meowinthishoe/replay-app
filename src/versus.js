// Two backups of my stats next to each other (src/before.js, /surf?before-1.0): what changed between them, or, once the
// leaderboards were wiped in between, how far I am with getting it all back.
import { pointsAt } from "./both.js";

const HAIR = 5e-4;
// far less than there was: the wipe has been, and what's there now belongs in a file of its own. (Runs only ever get more, so
// most of them gone says it too, also when I've played a lot since)
export function wiped(was, now) {
  const there = new Set(now.runs.map((r) => `${r[0]} ${r[4]}`)), left = was.runs.filter((r) => there.has(`${r[0]} ${r[4]}`)).length;
  return now.maps.length * 2 < was.maps.length || now.runs.length * 2 < was.runs.length || left * 2 < was.runs.length;
}

// ── points ── d: a backup · sys: a points system
// (one from before momentum v2 was in the app doesn't have those: they're worked out from the places that are in it)
export const guessed = (d, sys) => sys === "mm2" && !d.points.mm2;
export const worthOf = (m, sys) => m?.points?.[sys] ?? (m && sys === "mm2" ? pointsAt(m.rank, m.total, "mm2", m) : 0);
// only: worked out from the maps, also when it has the total (to compare it with one that hasn't)
export const totalOf = (d, sys, only = guessed(d, sys)) => (only ? d.maps.reduce((t, m) => t + (sys === "mm2" ? pointsAt(m.rank, m.total, "mm2", m) : worthOf(m, sys)), 0) : d.points[sys]?.total ?? null);
// → { from, to, about: worked out, for both of them the same way }
export function pointsOf(a, b, sys) {
  const about = guessed(a, sys) || guessed(b, sys);
  return { from: totalOf(a, sys, about), to: totalOf(b, sys, about), about };
}

// a: the older one, b: the newer → { wiped, runs: new ones, maps: [{ map, tier, status, was, now, faster: seconds, up: places,
// kind }] } · kind: "new" (not in a), "gone" (not in b), "pb", "slower" or "same"
export function compare(a, b) {
  const old = new Map(a.maps.map((m) => [m.id, m])), had = new Set(a.runs.map((r) => `${r[0]} ${r[4]}`)), maps = [];
  for (const now of b.maps) {
    const was = old.get(now.id) || null, faster = was ? was.time - now.time : null;
    old.delete(now.id);
    maps.push({ map: now.map, tier: now.tier, status: now.status, was, now, faster, up: was?.rank != null && now.rank != null ? was.rank - now.rank : null, kind: !was ? "new" : faster > HAIR ? "pb" : faster < -HAIR ? "slower" : "same" });
  }
  for (const was of old.values()) maps.push({ map: was.map, tier: was.tier, status: was.status, was, now: null, faster: null, up: null, kind: "gone" });
  return { wiped: wiped(a, b), runs: b.runs.filter((r) => !had.has(`${r[0]} ${r[4]}`)).length, maps };
}
// the rows of each list: [key, name, rows], the ones with something in them
const share = (m) => m.faster / m.was.time;
export function lists({ wiped: again, maps }) {
  const of = (kind) => maps.filter((m) => m.kind === kind);
  return (again ? [
    ["beaten", "beaten", of("pb").sort((x, y) => share(y) - share(x))],
    ["close", "not beaten yet", [...of("same"), ...of("slower")].sort((x, y) => share(y) - share(x))],
    ["gone", "not finished again", of("gone").sort((x, y) => (x.tier ?? 99) - (y.tier ?? 99) || (x.map < y.map ? -1 : 1))],
    ["new", "new maps", of("new").sort((x, y) => (y.now.date || 0) - (x.now.date || 0))],
  ] : [
    ["pb", "new pbs", of("pb").sort((x, y) => (y.now.date || 0) - (x.now.date || 0))],
    ["new", "new maps", of("new").sort((x, y) => (y.now.date || 0) - (x.now.date || 0))],
    ["up", "places won", maps.filter((m) => m.up > 0).sort((x, y) => y.up - x.up)],
    ["down", "places lost", maps.filter((m) => m.up < 0).sort((x, y) => x.up - y.up)],
    ["slower", "slower", of("slower").sort((x, y) => share(x) - share(y))],
    ["gone", "not there any more", of("gone")],
  ]).filter(([, , rows]) => rows.length);
}
