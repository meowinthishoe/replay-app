// What came with 1.10.0: the points plan, my lists of maps, notes at a moment, making room, somebody to chase, places at
// risk, and my best stages as one replay.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { decompress } from "../site/public/fzstd.js";
import { parseReplay, replayMovement } from "../site/public/surf-mtv.js";
import { ahead, behindMe, behindOnKsf, byRisk } from "../src/ahead.js";
import { Alerts } from "../src/alerts.js";
import { backup, readBackup } from "../src/backup.js";
import { best } from "../src/best.js";
import { sweep } from "../src/clean.js";
import { join } from "../src/join.js";
import { Lists, mapName } from "../src/lists.js";
import { Mine } from "../src/mine.js";
import { Moments } from "../src/moments.js";
import { onKsf, onMomentum, plan, usualGroup } from "../src/points.js";
import { Practice } from "../src/practice.js";
import { starts } from "../src/recap.js";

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
});

test("more points on ksf: the next group, maps to finish with the group I usually get, and bonuses", async () => {
  const site = await ksfSite(), m = (map, tier, time, label, more) => ({ map, tier, time, label, points: null, stages: [], bonus: [], fin: 1000, wr: 40, r10: 42, ...more });
  const maps = [m("surf_a", 1, "50.000", "g5"), m("surf_b", 1, "51.000", "g5"), m("surf_c", 1, "45.000", "g4"), m("surf_top", 1, "42.200", "g1"), m("surf_new", 1, null, null), m("surf_half", 1, null, null, { stages: [1, 1, 0] }), m("surf_hard", 2, null, null), m("surf_bonus", 1, "48.000", "g5", { bonus: [[1, 1, 0, "E"], [2, 1, 1, "D"], [3, 6, 0, "A"]] })];
  const d = { maps, finish: { 1: 11, 2: 30 } }, got = Object.fromEntries(onKsf(d, "normal", site).map((x) => [x.key, x]));
  assert.equal(usualGroup(maps, 1), 5);
  assert.deepEqual([got.surf_new.gain, got.surf_half.gain, got["surf_bonus b1"].gain], [31, 31, 5]);
  assert.match(got.surf_half.why, /^almost finished, 1 stage left, you'd likely get g5$/);
  assert.equal(got.surf_top.gain, 750); // the top 10 is 1,000 where g1 is 250
  assert.deepEqual([got.surf_hard, got["surf_bonus b2"], got["surf_bonus b3"]], [undefined, undefined, undefined]);
  assert.equal(onKsf(d, "push", site).find((x) => x.key === "surf_hard").gain, 50);
});

test("my lists: made, filled, renamed, and one map isn't on it twice under ksf's name", () => {
  const s = settings(), l = new Lists({ settings: s, now: () => 1 }), { id } = l.do({ create: { name: " to learn " } });
  assert.equal(mapName("Mesa"), "surf_mesa");
  assert.equal(mapName("<b>"), null);
  assert.deepEqual(l.do({ id, add: ["mesa", "surf_surreal"] }).lists[0], { id, name: "to learn", game: "momentum", alert: false, maps: ["surf_mesa", "surf_surreal"] });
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
