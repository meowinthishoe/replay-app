// milestones, the bonus hunter and a challenge with a friend
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { pointsAt, trackPointsAt } from "../src/both.js";
import { bestIn, mapsFor, score, weekOf, winner } from "../src/challenge.js";
import { ORDERS, prey, tracksOf } from "../src/hunter.js";
import { milestones, nth } from "../src/milestones.js";

// what the site's own code gives a place on a stage or bonus: it's taken out of its bundle, so the two can't drift apart
const LIB = new URL("../site/lib/", import.meta.url), code = readdirSync(LIB).filter((f) => f.endsWith(".js")).map((f) => readFileSync(new URL(f, LIB), "utf8")).find((t) => t.includes("function mm2Points(")), piece = (re) => re.exec(code)[0];
const theirs = new Function(`${piece(/var tierNum = .*;|function tierNum\([\s\S]*?\n}/)}\n${piece(/var MM2 = .*;/)}\n${piece(/function mm2Points\([\s\S]*?\n}/)}\n${piece(/function mm2Tracks\([\s\S]*?\n}/)}\nreturn mm2Tracks;`)();

const at = (d, h = 12) => new Date(2026, 0, d, h).getTime();

test("milestones: what was reached and when, and what's next", () => {
  const runs = Array.from({ length: 12 }, (_, i) => ({ map: `surf_${i}`, time: 50, date: at(i < 3 ? i + 1 : 10), track: "main" }));
  runs.push({ map: "surf_0", time: 40, date: at(2, 13), track: "main" }, { map: "surf_0", time: 9, date: at(1, 13), track: "s1" }, { map: "surf_0", time: 9, date: at(3, 13), track: "b1" }, { map: null, time: 9, date: at(1, 14), track: "main" });
  const d = milestones({
    runs: runs.reverse(), maps: runs.filter((r) => r.map).map((r) => ({ map: r.map.toUpperCase(), tier: r.map === "surf_2" ? 3 : 1 })), pbs: [{ map: "surf_0", tier: 1, rank: 90, date: at(2, 13) }, { map: "surf_4", tier: 1, rank: 8, date: at(10) }, { map: "surf_5", tier: 1, rank: 20, date: at(11) }],
    history: [["2026-01-02", 1200], ["2026-01-05", 5100]],
  });
  const said = Object.fromEntries(d.done.map((x) => [x.what, x.map ?? null]));
  assert.deepEqual(said, {
    "first map finished": "surf_0", "first stage finished": "surf_0", "first bonus finished": "surf_0", "first tier 3": "surf_2", "10th map finished": said["10th map finished"], "3 days in a row": null,
    "first run that's a top 100 place now": "surf_0", "first run that's a top 10 place now": "surf_4", "2,500 points": null, "5,000 points": null,
  });
  assert.ok(d.done.every((x, i) => !i || x.at <= d.done[i - 1].at));
  assert.deepEqual(d.next.find((x) => x.what === "maps finished"), { what: "maps finished", have: 12, want: 25 });
  assert.deepEqual(d.next.find((x) => x.what === "points"), { what: "points", have: 5100, want: 10000 });
  assert.deepEqual([1, 2, 3, 11, 12, 21, 100, 1000].map(nth), ["1st", "2nd", "3rd", "11th", "12th", "21st", "100th", "1,000th"]);
  assert.deepEqual(milestones({ runs: [] }), { done: [], next: [], tiers: [] });
});

test("the bonus hunter: ranked ones I haven't finished, with the points the site's own code gives", () => {
  const board = (trackType, trackNum, totalRuns, more = {}) => ({ totalRuns, leaderboard: { gamemode: 1, style: 0, type: 0, trackType, trackNum, tier: null, ...more } });
  const tracks = tracksOf([board(0, 1, 900, { tier: 2 }), board(1, 1, 800), board(1, 2, 700), board(2, 1, 300, { tier: 4 }), board(2, 2, 10, { tier: 1 }), board(2, 3, 50, { type: 1 }), board(2, 1, 5, { style: 2 }), board(2, 1, 5, { gamemode: 2 })]);
  assert.deepEqual(tracks, [[1, 1, 800, null, 2], [1, 2, 700, null, 2], [2, 1, 300, 4, 2], [2, 2, 10, 1, 2]]);
  const levels = Array.from({ length: 8 }, () => ({ tier: 2, rank: 300, total: 1000, level: 4.5 }));
  const all = prey([{ id: 7, map: "surf_a", tier: 2, total: 900, tracks }], new Set(["7 1 1"]), levels), of = (kind, n) => all.find((x) => x.kind === kind && x.n === n);
  assert.deepEqual(all.map((x) => `${x.kind} ${x.n} t${x.tier}`), ["stage 2 t2", "bonus 1 t4", "bonus 2 t1"]);
  assert.ok(of("stage", 2).rank > 50 && of("stage", 2).rank < 500);
  assert.equal(of("bonus", 2).rank, 4); // (too few for groups: my usual share of the leaderboard)
  for (const x of all) {
    const p = theirs({ tier: 2, boards: [{ type: x.kind === "stage" ? 1 : 2, rank: x.rank, total: x.total + 1, tier: x.kind === "stage" ? null : x.tier, of: 2 }] });
    assert.equal(x.points, p.stages + p.bonuses, `${x.kind} ${x.n}`);
  }
  assert.equal(pointsAt(12, 500, "mm2", { tier: 3 }), trackPointsAt(12, 500, 3));
  assert.deepEqual([...all].sort(ORDERS.easy)[0], of("stage", 2));
  assert.ok(prey([{ id: 7, map: "surf_a", tier: 2, total: 900, tracks }], new Set(), []).every((x) => x.points > 0 && x.rank >= 1));
});

test("a challenge: the same three maps for both, all week, and the times of that week only", () => {
  const maps = Array.from({ length: 90 }, (_, i) => ({ map: `surf_${i}`, tier: (i % 5) + 1, ranked: i % 9 !== 0, added: 0 })), now = Date.UTC(2026, 11, 27, 23, 59), week = weekOf(now);
  assert.deepEqual([week.key, weekOf(now + 60000).key, weekOf(now, 1).key, new Date(week.from).getUTCDay()], ["2026-12-21", "2026-12-28", "2026-12-14", 1]);
  const names = (...a) => mapsFor(...a).map((m) => m.map), its = names(maps, 5, 9, week);
  assert.deepEqual(names([...maps].reverse(), 9, 5, week), its);
  assert.deepEqual(mapsFor(maps, 5, 9, week).map((m) => m.tier), [1, 2, 3]);
  assert.equal(new Set(names(maps, 5, 9, week, "easy")).size, 3);
  // (one that comes in this week isn't in it, whatever it draws)
  assert.deepEqual(names([...maps, ...Array.from({ length: 200 }, (_, i) => ({ map: `surf_new${i}`, tier: 1, ranked: true, added: week.from + 5 }))], 5, 9, week), its);
  assert.notDeepEqual(names(maps, 5, 9, weekOf(now, 1)), its);
  assert.notDeepEqual(names(maps, 5, 10, week), its);
  const run = (time, t) => ({ time, createdAt: new Date(t).toISOString() });
  assert.deepEqual(bestIn([run(50, week.to), run(60, week.to - 1), run(61, week.from), run(40, week.from - 1)], week), { time: 60, runs: 2 });
  assert.equal(bestIn([run(40, week.from - 1)], week), null);
  const rows = [{ me: { time: 5 }, them: { time: 6 } }, { me: null, them: { time: 6 } }, { me: { time: 6 }, them: null }, { me: null, them: null }, { me: { time: 5 }, them: { time: 5 } }];
  assert.deepEqual([rows.map(winner), score(rows), score([rows[3]]).played], [["me", "them", "me", null, "tie"], { me: 2, them: 1, played: true }, false]);
});
