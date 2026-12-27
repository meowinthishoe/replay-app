// What came with 1.10.0: the points plan, my lists of maps, notes at a moment, making room, somebody to chase, places at
// risk, and my best stages as one replay. And with 1.13.0: what a time would be worth, and groups at risk.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { decompress } from "../site/public/fzstd.js";
import { parseReplay, replayMovement } from "../site/public/surf-mtv.js";
import { ahead, behindMe, behindOnKsf, byRisk, byRoom, inTop } from "../src/ahead.js";
import { Alerts } from "../src/alerts.js";
import { backup, readBackup } from "../src/backup.js";
import { best } from "../src/best.js";
import { sweep } from "../src/clean.js";
import { join } from "../src/join.js";
import { Lists, mapName } from "../src/lists.js";
import { Mine } from "../src/mine.js";
import { Moments } from "../src/moments.js";
import { around, betterOn, fromKsf, fromMomentum, groupAt, ksfPlace, pairs, placeFor, placesThere, pointsAt, roomIn, roughPlace } from "../src/both.js";
import { goodPlace, onKsf, onMomentum, plan, usualGroup, withOther } from "../src/points.js";
import { inOrder } from "../src/order.js";
import { Practice } from "../src/practice.js";
import { starts } from "../src/recap.js";
import { onKsfToo, onMomentum as onMm, typed } from "../src/whatif.js";
import { Worth } from "../src/worth.js";

const settings = (d = {}) => ({ get: (k) => d[k], set: (c) => Object.assign(d, c), d });
const DAY = 86400000, NOW = 1000 * DAY;
let n = 0;
const run = (secs, more = {}) => {
  let t = 0;
  const points = secs.map((s, i) => ({ stage: i + 1, cp: 1, label: `stage ${i + 1}`, time: (t += s) - s }));
  return { id: (++n).toString(16).padStart(16, "0"), map: "surf_a", date: NOW, points, time: t, mine: true, track: "main", style: 0, size: 1000, ...more };
};
// the site's own ksf code, with its imports where they are here
async function ksfSite() {
  const dir = mkdtempSync(path(tmpdir(), "surf-ksf-")), at = (f) => pathToFileURL(fileURLToPath(new URL(`../site/public/${f}`, import.meta.url))).href;
  writeFileSync(path(dir, "ksf.mjs"), readFileSync(new URL("../site/public/surf-ksf.js", import.meta.url), "utf8").replace('"/surf-depth.js"', JSON.stringify(at("surf-depth.js"))));
  try {
    return { ...(await import(at("surf-depth.js"))), ...(await import(pathToFileURL(path(dir, "ksf.mjs")).href)) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("what I usually get: the middle one of my newest runs, once there are three", () => {
  const a = run([10, 20], { date: 1 }), b = run([12, 24], { date: 2 }), c = run([11, 30], { date: 3 });
  assert.deepEqual(best([a, b]).rows.map((r) => r.usual), [null, null]);
  const d = best([a, b, c]);
  assert.deepEqual([d.rows.map((r) => [r.secs, r.usual]), d.usual, d.shaky], [[[10, 11], [20, 24]], 36, 1]);
  assert.equal(best([a, b, c, run([14, 22], { date: 4 })]).rows[0].usual, 11.5);
  // (every run the same: nothing is the furthest off)
  assert.equal(best([run([5, 5]), run([5, 5]), run([5, 5])]).shaky, null);
});

test("the plan: as few maps as it takes, and the easier of two that both get there", () => {
  const x = (key, gain, hard = 1) => ({ key, map: key, gain, hard }), all = [x("a", 300, 2), x("b", 250, 2), x("c", 240, 1), x("d", 50, 0.1), x("e", 20, 0.1)];
  const p = plan(all, 500);
  assert.deepEqual([p.items.map((i) => i.key), p.sum, p.enough, p.left], [["a", "c"], 540, true, 3]);
  assert.deepEqual(plan(all, 500, new Set(["a"])).items.map((i) => i.key), ["b", "c", "d"]);
  assert.deepEqual(plan(all, 40).items.map((i) => i.key), ["d"]);
  const less = plan(all, 5000);
  assert.deepEqual([less.items.length, less.sum, less.enough], [5, 860, false]);
  assert.deepEqual(plan([], 100), { items: [], sum: 0, enough: false, left: 0 });
});

test("more points on momentum: places to climb within the effort, and new maps at my level", () => {
  const step = (cut, gain) => ({ cut, gain, gap: cut / 2, rank: 100 - cut, byID: 7 });
  const climb = { climb: [{ map: "surf_a", tier: 2, rank: 200, steps: [step(0.5, 0), step(1, 30), step(2, 60), step(5, 200)] }, { map: "surf_b", tier: 2, rank: 20, steps: [null, null, null, step(5, 10)] }] };
  const fresh = (map, tier, mm, ksf) => ({ map, tier, pointsBy: { mm, ksf }, likely: { rank: 1234 } });
  const rec = { skill: { level: 3 }, improve: [{ map: "surf_a", tier: 2, gap: 0.5, gapPct: 0.9, gainBy: { ksf: 70, mm: 5 }, target: { label: "g3", byID: 5 } }], mmNew: { level: [fresh("surf_c", 3, 90, 78)], harder: [fresh("surf_d", 4, 400, 90)], beta: [] }, next: { level: [fresh("surf_c", 3, 90, 78)], easier: [], harder: [] } };
  const got = (sys, e) => Object.fromEntries(onMomentum(rec, climb, sys, e).map((x) => [x.key, x.gain]));
  assert.deepEqual(got("mm", "easy"), { surf_a: 30, surf_c: 90 });
  assert.deepEqual(got("mm", "push"), { surf_a: 200, surf_b: 10, surf_c: 90, surf_d: 400 });
  // (in another points system momentum's own places don't count)
  assert.deepEqual(got("ksf", "normal"), { surf_a: 70, surf_c: 78 });
  assert.match(onMomentum(rec, climb, "mm", "normal")[0].why, /^1\.000 s faster is #98, from #200$/);
  assert.deepEqual(onMomentum(null, null, "mm", "push"), []);
  // (momentum v2: the same, from its own list of new maps, and a beta map gives nothing)
  const v2 = { skill: { level: 3 }, mm2New: { level: [{ map: "surf_e", tier: 3, pointsBy: { mm2: 120 }, likely: { rank: 1234 } }] }, mmNew: { beta: [{ map: "surf_f", tier: 1, status: "beta", pointsBy: { mm: 900, mm2: 0 }, likely: { rank: 400, total: 1000 } }] } };
  const pbs = Array.from({ length: 20 }, (_, i) => ({ map: `surf_${i}`, tier: 1, rank: (i + 1) * 10, total: 1000 }));
  assert.deepEqual(onMomentum(v2, climb, "mm2", "easy", pbs).map((x) => [x.key, x.gain]), [["surf_a", 30], ["surf_e", 120]]);
});

test("momentum v2: the numbers from momentum's own guide to it, and what finishing a map brings", () => {
  const at = (ranks, total, tier) => ranks.map((r) => pointsAt(r, total, "mm2", { tier }));
  assert.deepEqual(at([1, 2, 3, 5, 10, 50, 100, 250, 500, 1000], 1000, 1), [2796, 1958, 1587, 1215, 840, 340, 222, 117, 64, 26]);
  assert.deepEqual(at([1, 2, 10, 50, 100, 295], 295, 4), [4010, 2780, 1140, 406, 233, 57]);
  assert.equal(pointsAt(1, 1000, "mm2", { tier: 1, status: "beta" }), 0);
  // (a first finish: all of it, without ksf's points for finishing on top)
  const d = { rank: 50, total: 295, wr: 40, mine: null, tier: 4, status: null };
  assert.equal(onMm(50, d, "mm2", 70).gain, 406);
  assert.equal(onMm(50, { ...d, mine: { rank: 100, time: 60 } }, "mm2", 70).gain, 406 - 233);
});

test("the three kinds of plan aren't the same one: new maps go by my usual, my good or my best runs", () => {
  const pbs = Array.from({ length: 20 }, (_, i) => ({ map: `surf_${i}`, tier: 2, rank: (i + 1) * 20, total: 1000 })), at = (best, likely = { rank: 210, total: 1000 }, tier = 2, list = pbs) => goodPlace(list, tier, likely, best);
  assert.deepEqual([at(0.5), at(0.25), at(0.1)], [210, 120, 60]);
  assert.deepEqual([at(0.1, { rank: 25, total: 60 }), at(0.1, { rank: 7, total: 7 }), at(0.25, { rank: 50, total: 1000 })], [11, 7, 50]); // (not the top 10, and never worse than usual)
  assert.deepEqual([at(0.1, undefined, 6), at(0.1, undefined, 2, pbs.slice(0, 4))], [210, 210]); // (too little to go by)
  const m = (map, rank) => ({ map, tier: 2, status: "beta", likely: { rank, total: 1000 }, pointsBy: { mm: 300 } }), rec = { skill: { level: 2 }, mmNew: { beta: [m("surf_x", 210), m("surf_y", 220), m("surf_z", 230)] } };
  const all = ["easy", "normal", "push"].map((e) => onMomentum(rec, null, "mm", e, pbs)), [easy, normal, push] = all.map((x) => x[0]);
  assert.ok(easy.gain === 300 && normal.gain > easy.gain && push.gain > normal.gain);
  assert.deepEqual([easy.why, normal.why, push.why], ["not finished yet, you'd likely be around #210 (beta map)", "not finished yet, with a good run you'd be around #120 (beta map)", "not finished yet, with a great run you'd be around #60 (beta map)"]);
  assert.deepEqual(all.map((x) => plan(x, 900).items.length), [3, 3, 2]);
});

test("more points on ksf: the next group, maps to finish with the group I usually get, and bonuses", async () => {
  const site = await ksfSite(), m = (map, tier, time, label, more) => ({ map, tier, time, label, points: null, stages: [], bonus: [], fin: 1000, wr: 40, r10: 42, ...more });
  const maps = [m("surf_a", 1, "50.000", "g5"), m("surf_b", 1, "51.000", "g5"), m("surf_c", 1, "45.000", "g4"), m("surf_top", 1, "42.200", "g1"), m("surf_new", 1, null, null), m("surf_half", 1, null, null, { stages: [1, 1, 0] }), m("surf_hard", 2, null, null), m("surf_bonus", 1, "48.000", "g5", { bonus: [[1, 1, 0, "E"], [2, 1, 1, "D"], [3, 6, 0, "A"]] })];
  const d = { maps, finish: { 1: 11, 2: 30 } }, got = Object.fromEntries(onKsf(d, "easy", site).map((x) => [x.key, x])), fresh = (e) => onKsf(d, e, site).find((x) => x.key === "surf_new");
  assert.deepEqual([usualGroup(maps, 1), usualGroup(maps, 1, 0.25), usualGroup(maps, 1, 0.1)], [5, 4, 1]);
  assert.deepEqual(["easy", "normal", "push"].map((e) => fresh(e).gain), [31, 51, 261]);
  assert.match(fresh("normal").why, /, with a good run you'd get g4$/);
  assert.deepEqual([got.surf_new.gain, got.surf_half.gain, got["surf_bonus b1"].gain], [31, 31, 5]);
  assert.match(got.surf_half.why, /^almost finished, 1 stage left, you'd likely get g5$/);
  assert.equal(got.surf_top.gain, 750); // the top 10 is 1,000 where g1 is 250
  assert.deepEqual([got.surf_hard, got["surf_bonus b2"], got["surf_bonus b3"]], [undefined, undefined, undefined]);
  assert.equal(onKsf(d, "push", site).find((x) => x.key === "surf_hard").gain, 280);
});

test("both games: the maps I have a time on in one of them, under each one's name, and only when it's the same map", () => {
  const k = (map, time, wr = 40, label = time && "g5") => ({ map, time, wr, label }), r = (map, time, more) => ({ map, time, mapID: 1, tier: 2, rank: 50, total: 900, wrDiff: "20.000", ...more });
  const got = pairs(
    [r("surf_mesa", "1:00.000"), r("Surf_New", "1:01.000"), r("surf_mine", "50.000"), r("surf_other", "2:00.000"), r("surf_short", "20.000", { rank: null, wrDiff: null })],
    [{ id: 7, map: "surf_theirs", tier: 3, finishers: 500 }, { id: 8, map: "surf_neither", tier: 1 }],
    [k("surf_mesa_fixed", "1:12.500"), k("surf_new", null), k("surf_theirs", "45.000"), k("surf_neither", null), k("surf_other", "50.000"), k("surf_short", "50.000")],
  );
  assert.deepEqual(got.map((x) => [x.map, x.ksf, x.id, x.on.momentum, x.on.ksf]), [["surf_theirs", "surf_theirs", 7, null, 45], ["surf_mesa", "surf_mesa_fixed", 1, 60, 72.5], ["Surf_New", "surf_new", 1, 61, null]]);
  assert.deepEqual(got.map((x) => [betterOn(x, "momentum"), betterOn(x, "ksf")]), [[false, true], [true, false], [true, false]]);
});

test("both games: a map that's finished here, without its time yet, isn't one I've only finished on ksf", () => {
  const k = [{ map: "surf_a", time: "45.000", wr: 40, label: "g5" }], there = (done) => [{ id: 7, map: "surf_a", tier: 1, ...(done && { done }) }];
  assert.deepEqual([pairs([], there(false), k).length, pairs([], there(true), k).length], [1, 0]);
});

test("a guess of my time on the game I haven't finished a map on: by how my times on both usually compare", () => {
  const mine = (n, secs) => ({ map: `surf_${n}`, time: `${secs}.000`, mapID: n }), k = (n, secs, wr = 20) => ({ map: `surf_${n}`, time: secs && `${secs}.000`, wr, label: null });
  const both = [50, 40, 30, 50, 40], there = [55, 44, 33, 55, 59], rows = (n) => pairs([...both.slice(0, n).map((s, i) => mine(i, s)), mine(8, 50)], [{ id: 9, map: "surf_9", tier: 1 }], [...there.slice(0, n).map((s, i) => k(i, s)), k(8, null), k(9, 44)]);
  const guess = (n) => rows(n).filter((r) => r.guess).map((r) => [r.map, +r.guess.toFixed(3)]);
  assert.deepEqual(guess(5), [["surf_9", 40], ["surf_8", 55]]);
  assert.deepEqual(guess(4), [["surf_9", 44], ["surf_8", 50]]); // (too few to go by)
  // (on ksf also with a good and a great run, by the maps where I was the closest to my time on momentum)
  const some = [1.05, 1.1, 1.15, 1.2, 1.25].map((x, i) => [i, 40, 40 * x]), fresh = pairs([...some.map(([i, s]) => mine(i, s)), mine(8, 50)], [], [...some.map(([i, , s]) => k(i, s)), k(8, null)]).find((r) => r.map === "surf_8");
  assert.deepEqual([fresh.guess, fresh.good.normal, fresh.good.push].map((s) => +s.toFixed(2)), [57.5, 55, 52.5]);
  assert.equal(around(59.97), "1:00.0");
  assert.deepEqual([around(64.56), around(119.97), around(48.123)], ["1:04.6", "2:00.0", "48.1"]);
});

test("the place a time would get on a leaderboard, in a few looks", async () => {
  for (const total of [0, 1, 99, 100, 101, 1234]) {
    const times = Array.from({ length: total }, (_, i) => 40 + i);
    for (const secs of [30, 40, 40.5, 138.5, 139, 139.5, 140, 900.2, 5000]) {
      let looks = 0;
      const got = await placeFor(secs, async (n) => (looks++, { total, times: times.slice(n * 100, n * 100 + 100) }));
      assert.deepEqual(got, { rank: times.filter((t) => t <= secs).length + 1, total, wr: times[0] ?? null }, `${secs} of ${total}`);
      assert.ok(looks <= 6);
    }
  }
});

test("a bit faster than my place is found right above it, in fewer looks", async () => {
  const times = Array.from({ length: 5000 }, (_, i) => 40 + i);
  for (const mine of [1, 2, 100, 101, 350, 2600, 5000]) for (const by of [0.5, 3, 40, 150, 700, 4900]) {
    const secs = 39.5 + mine - by, asked = [], at = new Map();
    const got = await placeFor(secs, async (n) => (asked.push(n), { total: 5000, times: times.slice(n * 100, n * 100 + 100) }), mine);
    assert.equal(got.rank, times.filter((t) => t <= secs).length + 1, `#${mine}, ${by} faster`);
    assert.ok(asked.length <= (by < 100 ? 3 : 9), `${asked}`);
    assert.equal(new Set(asked.slice(1)).size, asked.length - 1, `${asked}`);
  }
});

test("what a time would be worth: without my own run in the way, and a page only asked for once", async () => {
  const board = Array.from({ length: 250 }, (_, i) => ({ time: 40 + i, rank: i + 1, userID: i + 1 })), asked = [];
  const get = async (url) => {
    asked.push(url);
    const q = new URL(url).searchParams;
    if (!url.includes("leaderboard")) return { id: 7 };
    if (q.has("userIDs")) return { data: board.filter((e) => e.userID === Number(q.get("userIDs"))) };
    return { totalCount: 250, data: board.slice(Number(q.get("skip")), Number(q.get("skip")) + 100) };
  };
  const w = new Worth({ get, me: 200 }), of = async (secs) => (({ rank, total }) => [rank, total])(await w.place(7, secs));
  assert.deepEqual(await of(39), [1, 250]);
  assert.deepEqual(await of(100.5), [62, 250]);
  assert.deepEqual(await of(239), [200, 250]); // (my own time)
  assert.deepEqual(await of(239.5), [200, 250]); // (slower: my own run isn't in front of me)
  assert.deepEqual(await of(1000), [250, 250]);
  assert.equal(new Set(asked).size, asked.length);
  assert.deepEqual(await new Worth({ get, me: 999 }).place(7, 1000), { rank: 251, total: 251, wr: 40, mine: null });
  assert.equal((await new Worth({ get }).place(7, 40.5)).rank, 2);
  assert.equal(await w.idOf("surf_a"), 7);
});

test("what if: a typed time, and what it gets on both games", async () => {
  const site = await ksfSite();
  assert.deepEqual(["1:23.456", " 83.4 ", "83,4", "1:02:03", "0", "", "1:75", "abc", "-5", "1:2:3:4"].map(typed), [83.456, 83.4, 83.4, 3723, null, null, null, null, null, null]);
  const mine = { time: 50, rank: 500 };
  const x = onMm(45, { rank: 100, total: 1000, wr: 40, mine }, "ksf");
  assert.deepEqual([x.record, x.rank, x.group, x.from, x.gain], [false, 100, groupAt(100, 1000), { rank: 500, group: groupAt(500, 1000) }, pointsAt(100, 1000, "ksf") - pointsAt(500, 1000, "ksf")]);
  assert.equal(onMm(39, { rank: 1, total: 1000, wr: 40, mine }, "mm").record, true);
  assert.deepEqual([onMm(50, { rank: 500, total: 1000, wr: 40, mine }, "mm").gain, onMm(55, { rank: 600, total: 1000, wr: 40, mine }, "mm").gain], [0, 0]);
  assert.equal(onMm(45, { rank: 5, total: 10, wr: 40, mine: null }, "ksf", 20).gain, pointsAt(5, 10, "ksf") + 20);
  const m = { map: "surf_a", time: "50.000", label: "g5", points: 20, wr: 40, r10: 42, fin: 1000 }, k = (secs, more) => onKsfToo(secs, { ...m, ...more }, site, 9);
  assert.deepEqual([k(39).to, k(39).gain, k(41.9).to, k(41.9).gain], ["wr", 9980, "top 10", 980]);
  assert.deepEqual([k(50).gain, k(60).gain, k(49.999).to], [0, 0, "g5"]);
  assert.deepEqual([k(41, { time: null, label: null, points: null }).gain, k(500, { time: null, label: null, points: null }).to, k(500, { time: null, label: null, points: null }).gain], [1009, "past g5", 9]);
  assert.equal(ksfPlace({ ...m, fin: 5 }, 45, site), null);
});

test("ksf's servers: my momentum times, with the group each would get there and whether I've finished it there too", async () => {
  const site = await ksfSite(), k = (map, tier, time = null, more = {}) => ({ map, tier, time, label: time && "g5", wr: 40, r10: 42, fin: 1000, ...more }), r = (map, time) => ({ map, time, mapID: 1, tier: 1 });
  const d = { maps: [k("surf_Slow", 1), k("surf_top", 1), k("surf_wr", 2), k("surf_mesa_fixed", 1, "50.000"), k("surf_few", 1, null, { fin: 5 }), k("surf_theirs", 1, "45.000")] };
  const rows = pairs([r("surf_slow", "500.000"), r("surf_top", "41.500"), r("surf_wr", "39.000"), r("surf_mesa", "50.000"), r("surf_few", "45.000"), r("surf_gone", "45.000")], null, d.maps);
  assert.deepEqual(placesThere(rows, d, site).map((x) => [x.map, x.tier, x.secs, x.place, x.done]), [["surf_top", 1, 41.5, "top 10", false], ["surf_mesa_fixed", 1, 50, "about g5", true], ["surf_Slow", 1, 500, "g6 or lower", false], ["surf_few", 1, 45, null, false], ["surf_wr", 2, 39, "the wr", false]]);
});

test("best possible times: by the seconds to win, or by the points, also while some of those aren't known yet", () => {
  const all = [["a", 2.5], ["b", 0.6], ["c", 3], ["d", 0]].map(([map, gap]) => ({ map, gap })), order = (by, points) => inOrder(all, by, (b) => points[b.map]).map((b) => b.map).join("");
  assert.equal(order("time", { b: 90 }), "cabd");
  assert.equal(order("points", {}), "abcd");
  assert.equal(order("points", { b: 90 }), "bacd");
  assert.equal(order("points", { a: -1, b: 5, c: 90 }), "cbda");
});

test("groups at risk: how many can still pass me, the closest first for how high I am", () => {
  const end = roomIn(11, 1000).end;
  assert.deepEqual([roomIn(end, 1000).room, roomIn(end + 1, 1000).room > 0, roomIn(10, 1000), roomIn(999, 1000), roomIn(null, 1000), roomIn(50, null)], [0, true, null, null, null, null]);
  assert.equal(groupAt(end, 1000), "g1");
  assert.equal(groupAt(end + 1, 1000), "g2");
  assert.deepEqual(byRoom([{ rank: 1000, room: 10 }, { rank: 20, room: 1 }, { rank: 300, room: 0 }]).map((r) => r.rank), [300, 1000, 20]);
});

// (the site doesn't hand its rules out, so src/both.js has them too: they have to say the same)
test("what a place on momentum gives is what the site says", async () => {
  const was = process.env.DEMO;
  process.env.DEMO = "1";
  try {
    const { default: surf } = await import("../site/api/surf.js"), d = JSON.parse(await new Promise((ok) => surf({ url: "/api/surf?recommend=", method: "GET", headers: {} }, { setHeader() {}, end: (b) => ok(String(b)) })));
    for (const { likely: l } of [...d.next.level, ...d.next.harder, ...Object.values(d.mmNew).flat()]) assert.equal(pointsAt(l.rank, l.total, "mm"), l.pointsBy.mm, `#${l.rank} of ${l.total}`);
    // (momentum v2's have the points for finishing the map in them)
    for (const m of [...d.next.level, ...d.next.harder, ...Object.values(d.mmNew).flat(), ...Object.values(d.mm2New).flat()]) assert.equal(pointsAt(m.likely.rank, m.likely.total, "mm2", m), m.pointsBy.mm2, `${m.map}, #${m.likely.rank} of ${m.likely.total}`);
    assert.ok(d.improve.length > 2);
    for (const m of d.improve) assert.equal(groupAt(m.rank, m.total), m.group);
    // (v1 goes by the map: close is enough)
    for (const m of d.improve) for (const [sys, off] of [["mm", 0], ["mm2", 0], ["ksf", 0], ["ksf1", 0.3]]) {
      const gain = Math.max(0, pointsAt(m.target.rank, m.total, sys, m) - pointsAt(m.rank, m.total, sys, m));
      assert.ok(Math.abs(gain - m.gainBy[sys]) <= off * m.gainBy[sys] + 1e-9, `#${m.rank} to #${m.target.rank} of ${m.total} (${sys}): ${gain}, not ${m.gainBy[sys]}`);
    }
  } finally {
    if (was == null) delete process.env.DEMO;
    else process.env.DEMO = was;
  }
});

test("faster on the other game: what that time would give here, both ways", async () => {
  const site = await ksfSite(), m = (map, time, label) => ({ map, tier: 1, time, label, points: null, stages: [], bonus: [], fin: 1000, wr: 40, r10: 42 });
  const row = (map, momentum, ksf, more) => ({ map, ksf: map, tier: 1, on: { momentum, ksf }, ...more });
  const maps = [m("surf_slow", "1:12.500", "g6"), m("surf_top", "50.000", "g5"), m("surf_new", null, null), m("surf_same", "50.000", "g5"), m("surf_ahead", "45.000", "g4"), m("surf_none", "9:00.000", "no group")], d = { maps, finish: { 1: 11 } };
  const rows = [row("surf_slow", 44, 72.5), row("surf_top", 41.5, 50), row("surf_new", 44, null, { guess: 45 }), row("surf_same", 49.9, 50), row("surf_ahead", 46, 45), row("surf_none", 500, 540)], ksf = fromMomentum(rows, d, site), of = (l) => Object.fromEntries(l.map((x) => [x.key, x]));
  const got = of(ksf);
  assert.equal(got.surf_ahead, undefined);
  assert.equal(got.surf_top.gain, 980);
  assert.equal(got.surf_same.gain, 0);
  const g = Number(/about g(\d), from g6$/.exec(got.surf_slow.why)[1]);
  assert.equal(got.surf_slow.gain, [250, 150, 80, 40, 20][g - 1] - 10);
  assert.match(got.surf_slow.why, /^1:12\.500 here, 44\.000 on momentum mod: 28\.500 s faster\. /);
  assert.ok(got.surf_new.fresh && got.surf_new.gain > 11);
  assert.match(got.surf_new.why, /^44\.000 on momentum mod, so a guess for here is 45\.0: about g\d$/);
  assert.equal(ksf[0].key, "surf_top");

  const back = of(fromKsf([row("surf_a", 60, 50, { rank: 500, total: 1000, would: { rank: 20, total: 1000 } }), row("surf_b", null, 50, { guess: 48, would: { rank: 200, total: 1001, about: true } }), row("surf_c", 60, 50), row("surf_d", 50, 60, { would: { rank: 1, total: 9 } })], "mm"));
  assert.deepEqual(Object.keys(back).sort(), ["surf_a", "surf_b"]);
  assert.equal(back.surf_a.gain, pointsAt(20, 1000, "mm") - pointsAt(500, 1000, "mm"));
  assert.match(back.surf_a.why, /that time is about #20 \(g1\), from #500 \(g6\)$/);
  assert.match(back.surf_b.why, /a guess for here is 48\.0: roughly #200 \(g5\)$/);
  assert.equal(of(fromKsf([row("surf_b", null, 50, { guess: 48, would: { rank: 5, total: 100 } })], "ksf", { 1: 11 })).surf_b.gain, 3011);

  // in the plan: instead of a guess about a new map, but a climb that gives more stays
  const x = (key, gain, kind) => ({ key, map: key, gain, kind }), all = of(withOther([x("a", 90, "new"), x("b", 90, "climb"), x("c", 5, "climb")], [x("a", 30, "other"), x("b", 30, "other"), x("c", 30, "other"), x("e", 0, "other")]));
  assert.deepEqual(Object.values(all).map((i) => [i.key, i.gain]), [["a", 30], ["b", 90], ["c", 30]]);
  assert.deepEqual(roughPlace({ on: { momentum: null, ksf: 50 }, label: "g3", finishers: 999 }), { rank: 70, total: 1000 });
});

test("my lists: made, filled, renamed, and one map isn't on it twice under ksf's name", () => {
  const s = settings(), l = new Lists({ settings: s, now: () => 1 }), { id } = l.do({ create: { name: " to learn " } });
  assert.equal(mapName("Mesa"), "surf_mesa");
  assert.equal(mapName("<b>"), null);
  assert.deepEqual(l.do({ id, add: ["mesa", "surf_surreal"] }).lists[0], { id, name: "to learn", game: "momentum", alert: false, records: false, maps: ["surf_mesa", "surf_surreal"] });
  assert.equal(l.do({ id, add: "surf_mesa_fixed" }).already, true);
  assert.match(l.do({ id, add: "../x" }).error, /isn't a map/);
  assert.match(l.do({ create: { name: "To Learn" } }).error, /already/);
  assert.equal(l.do({ create: { name: "to learn", maps: ["surf_a"], game: "ksf" } }).name, "to learn 2");
  assert.match(l.do({ id: "nope", add: "surf_a" }).error, /isn't there/);
  l.do({ id, name: "learn", });
  l.do({ id, alert: true });
  l.do({ id, drop: "surf_surreal" });
  assert.deepEqual([l.all[0].name, l.all[0].maps, l.alerts.get("surf_mesa_fixed"), l.alerts.size], ["learn", ["surf_mesa"], "learn", 2]);
  assert.equal(l.do({ remove: id }).lists.length, 1);
});

test("ksf's servers: a map on one of my lists is told about, with the list's name", async () => {
  const s = settings({ lists: [{ id: "1", name: "with friends", game: "ksf", alert: true, maps: ["surf_mesa"] }, { id: "2", name: "off", game: "ksf", alert: false, maps: ["surf_b"] }] }), said = [];
  const on = (map) => ({ name: map, address: "1.2.3.4:27015", map, tier: 1, kind: "staged", players: 3, left: 600 });
  await new Alerts({ settings: s, lists: new Lists({ settings: s }), tell: (x) => said.push(x), servers: async () => [on("surf_mesa_fixed"), on("surf_b")] }).onServers();
  assert.deepEqual(said.map((x) => [x.title, x.body.split("\n")[0]]), [["surf_mesa_fixed is on ksf surf_mesa_fixed", "it's on “with friends” · t1, staged"]]);
});

test("notes at a moment: kept with their replay, listed on the map, and in the backup", () => {
  const s = settings(), m = new Moments({ settings: s, now: () => 5 }), hash = "a".repeat(40), rec = "replay_css_x.rec";
  assert.equal(m.do({ add: { map: "Surf_A", replay: hash, t: 12.34567, text: " turn\nearlier ", run: { time: 50, date: 9, track: "s2" } }, replay: hash }).moments[0].text, "turn earlier");
  m.do({ add: { map: "surf_a", replay: rec, t: 3, text: "x" } });
  assert.deepEqual(m.do({ map: "surf_a" }).moments.map((x) => [x.t, x.href]), [[3, `/replay/ksf/surf_a/${rec}?t=3`], [12.346, `/replay/surf_a?run=${hash}&t=12.346`]]);
  for (const bad of [{ map: "surf_a", replay: "../x", t: 1, text: "x" }, { map: "surf_a", replay: hash, t: NaN, text: "x" }, { map: "surf_a", replay: hash, t: 1, text: "  " }]) assert.ok(m.do({ add: bad }).error);
  const l = new Lists({ settings: s });
  l.do({ create: { name: "x", maps: ["surf_a"] } });
  const back = readBackup(backup(s));
  assert.deepEqual([back.settings.moments, back.settings.lists, back.left], [s.d.moments, s.d.lists, []]);
  m.do({ remove: m.items[0].id });
  assert.equal(m.items.length, 1);
});

test("making room: only old, slow runs of mine that nothing needs", () => {
  const old = NOW - 200 * DAY, at = (secs, more) => run(secs, { date: old, ...more });
  const pb = at([10, 20]), stage = at([9, 30]), looped = at([15, 25]), noted = at([16, 25]), slow = at([17, 25]), theirs = at([30, 30], { mine: false }), unknown = at([18, 25], { date: null }), bonus = at([90], { track: "b1", points: [] });
  const fresh = Array.from({ length: 6 }, (_, i) => run([20, 30], { date: NOW - i * DAY })), all = [pb, stage, looped, noted, slow, theirs, unknown, bonus, ...fresh];
  const look = (more) => sweep(all, { days: 90, now: NOW, practice: [{ run: looped.id }], moments: [{ map: "surf_a", run: { time: noted.time, date: noted.date, track: "main" } }], ...more });
  const d = look();
  assert.deepEqual(d.go.map((r) => r.id), [slow.id]);
  assert.deepEqual([d.bytes, d.all, d.mine], [1000, { runs: 14, bytes: 14000 }, { runs: 13, bytes: 13000 }]);
  assert.equal(look({ days: 365 }).go.length, 0);
  // (the newest five stay however old they are)
  assert.equal(sweep([pb, stage, looped, noted, slow], { days: 30, now: NOW }).go.length, 0);
  // (five runs, also when each is in both of the game's folders)
  const both = [0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1].map(() => run([20 + i, 30], { date: old - i * DAY })));
  assert.deepEqual(sweep(both, { days: 30, now: NOW }).go.map((r) => r.id), both.slice(10).map((r) => r.id));
});

test("somebody to chase: the next group's run, or the nearest one that's faster on that part", async () => {
  const secs = { 1: 9, 2: 12, 3: 12.5, 4: 11, 5: 12 }, hash = (r) => String(r).repeat(40).slice(0, 40), asked = [];
  const get = async (url) => {
    if (!url.includes("leaderboard")) return { id: 4 };
    const take = Number(/take=(\d+)/.exec(url)[1]), skip = Number(/skip=(\d+)/.exec(url)[1]);
    return { data: Array.from({ length: take }, (_, i) => ({ rank: skip + i + 1, time: 40 + skip + i, userID: skip + i, user: { alias: `p${skip + i + 1}` }, downloadURL: `https://cdn/runs/${hash(skip + i + 1)}` })) };
  };
  const site = (mine) => ({ get, state: async () => mine, group: async (_m, g) => (g === "g4" ? { error: 1 } : { replay: `https://cdn/runs/${hash(1)}`, seconds: 39, by: "bob" }), replay: { read: async (h) => (asked.push(h[0]), h), parse: (h) => ({ time: 50, points: [{ stage: 1, cp: 1, time: 0 }, { stage: 2, cp: 1, time: secs[h[0]] }] }) } });
  const what = { map: "surf_a", key: "1/1", me: 99 }, near = await ahead({ ...what, which: "near", under: 11.5 }, site({ rank: 6, group: "g1" }));
  assert.deepEqual([near.label, near.secs, near.slower, asked], ["#4 p4", 11, undefined, ["5", "4"]]);
  const none = await ahead({ ...what, which: "near", under: 5 }, site({ rank: 6 }));
  assert.deepEqual([none.label, none.slower], ["#1 p1".replace("#1", "the wr"), true]);
  assert.deepEqual(await ahead({ ...what, which: "next" }, site({ rank: 500, group: "g5" })), { hash: hash(1), time: 39, label: "g3 bob", secs: 9 });
  assert.equal((await ahead({ ...what, which: "next" }, site({ rank: 3 }))).label, "#2 p2");
  await assert.rejects(ahead({ ...what, which: "next" }, site({ rank: 1 })), /you have the record/);
  await assert.rejects(ahead({ ...what, which: "near" }, site(null)), /leaderboard/);
});

test("the practice list: races whoever was picked, and says when I've passed them", async () => {
  const mine = run([10, 20], { date: 1 }), lib = { runs: [mine], find: (id) => lib.runs.find((r) => r.id === id) }, s = settings(), p = new Practice({ settings: s, library: lib, now: () => 2 });
  p.add(mine, { key: "1/1", label: "stage 1", from: 0, to: 10 }, { wr: { hash: "b".repeat(40), time: 20, player: "x" } });
  const m = new Mine({ settings: s, library: lib, practice: p, ahead: async (q) => ({ hash: "c".repeat(40), time: 29, label: `${q.which} ${q.under}`, secs: 9.5 }) }), { id } = p.items[0];
  await m.faster({ ghost: { id, which: "near" } });
  assert.deepEqual([p.items[0].ghost, p.view()[0].passed], [{ kind: "near", hash: "c".repeat(40), time: 29, label: "near 10", secs: 9.5 }, false]);
  assert.deepEqual(readBackup(backup(s)).left, []);
  lib.runs.push(run([10, 18], { date: 3 }));
  assert.equal(p.view()[0].passed, true);
  await m.faster({ ghost: { id, which: "wr" } });
  assert.equal(p.items[0].ghost, null);
  assert.match((await m.faster({ ghost: { id, which: "x" } })).error, /isn't on the list/);
});

test("places at risk: who's next behind me, the closest first", async () => {
  const board = { 1: [[5, 50], [9, 50.1], [7, 60]], 2: [[9, 30]], 3: [[1, 1]] };
  const { rows, failed } = await behindMe([1, 2, 3, 4].map((id) => ({ id, map: `surf_${id}`, tier: 2 })), { me: 9, get: async (url) => ({ data: board[/maps\/(\d)/.exec(url)[1]].map(([userID, time], i) => ({ userID, time, rank: i + 1, user: { alias: `p${userID}` } })) }) });
  assert.equal(failed, 1);
  const ksf = behindOnKsf({ map: "surf_k", rows: [{ rank: 1, time: 20, me: true }, { rank: 2, time: 20.01, player: "eve", date: 5, file: "x.rec" }] }, 3);
  assert.deepEqual(byRisk([...rows, ksf]).map((r) => [r.map, r.rank, r.behind?.name ?? null]), [["surf_k", 1, "eve"], ["surf_1", 2, "p7"], ["surf_2", 1, null]]);
  assert.equal(behindOnKsf({ map: "surf_k", rows: Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, time: 20 + i, me: i === 9 })) }).past, true);
  assert.equal(behindOnKsf({ rows: [] }), null);
});

// a whole replay file: its header and splits, and one that join() made of straight lines to take apart again
test("best stages as one replay: each part is where its run was, and the times add up", async () => {
  const { flat } = await import("./replays.mjs");
  const a = flat({ secs: [2, 3, 2], y: 0, speed: 500 }), b = flat({ secs: [2.5, 2.2, 2.4], y: 90, speed: 800 }), runs = [a, b].map((f, i) => ({ ...parseReplay(f), id: String(i), track: "main", mine: true }));
  const d = best(runs);
  assert.deepEqual([d.total, d.rows.map((r) => r.id)], [6.2, ["0", "1", "0"]]);
  const { file, time } = join(a, d.rows.map((r) => [a, b][r.id]), 123), made = parseReplay(file), m = replayMovement(file, { zstd: (x) => decompress(x) });
  assert.deepEqual([time, made.time, made.player, made.date, made.map], [6.2, 6.2, "best stages", 123, "surf_flat"]);
  assert.deepEqual(starts(made).map((p) => p.time), [0, 2, 4.2]);
  const at = (t) => m.y[Math.round((t - m.t0) / m.interval)];
  assert.deepEqual([0.5, 1.9, 2.1, 4.1, 4.3, 6.1].map(at), [0, 0, 90, 90, 0, 0]);
  // (and its places are the run's own: a second into the second part, b had gone its first part and a second)
  assert.ok(Math.abs(m.x[Math.round((3 - m.t0) / m.interval)] - 800 * 3.5) < 13);
  assert.throws(() => join(a, [a]), /nothing to put together/);
  assert.throws(() => join(a, [a, flat({ secs: [2, 3] }), a]), /same stages/);
});

test("in the top 10 only with a rank: nothing known isn't rank 0", () => {
  assert.deepEqual([1, 10, 11, 0, null, undefined].map((rank) => inTop({ rank })), [true, true, false, false, false, false]);
  assert.ok(!inTop(null));
});
