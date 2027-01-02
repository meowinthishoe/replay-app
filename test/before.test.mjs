import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Before, LIMIT, merged, shot } from "../src/before.js";
import { compare, lists, pointsOf, wiped } from "../src/versus.js";
import { Betas, Grab, listed } from "../src/grab.js";
import { Library } from "../src/library.js";
import { mtv } from "./library.test.mjs";

const ME = "76561197960265733", sha = (b) => createHash("sha1").update(b).digest("hex");
const temp = () => mkdtempSync(join(tmpdir(), "surf-before-"));
const map = (id, time, more = {}) => ({ id, map: `surf_${id}`, tier: 1, status: null, time, rank: 5, total: 100, group: "g2", wrDiff: 1, date: 1, points: { mm: 10 }, ...more });
const snap = (maps, runs, more = {}) => ({ stats: { level: 1 }, pending: 0, points: { mm: { total: maps.length * 10, history: [["2026-12-01", 5]] } }, maps, runs, ...more });
const some = (n, from = 0) => Array.from({ length: n }, (_, i) => [from + i, "surf_1", "main", 50 + i, from + i]);

test("my pbs with a replay: every page of them, once each", async () => {
  const hash = (i) => sha(String(i)), asked = [];
  let hiccups = 2;
  const get = async (url) => {
    // (beta maps are asked about one at a time: 5 has a pb and a slower run, 6 can't be read)
    const map = new URL(url).searchParams.get("mapID");
    if (map) asked.push(url);
    if (map === "8") return { data: [] };
    if (map === "6") throw new Error("offline");
    if (map === "9") throw Object.assign(new Error("momentum mod answered 403"), { status: 403 });
    if (map === "10" && hiccups-- > 0) throw Object.assign(new Error("momentum mod answered 502"), { status: 502 });
    if (map) return { data: [{ createdAt: "2026-12-02T00:00:00Z", leaderboardRun: { replayHash: hash("beta") } }, { createdAt: "2026-12-01T00:00:00Z" }] };
    const skip = Number(new URL(url).searchParams.get("skip"));
    asked.push(url);
    return { data: Array.from({ length: skip ? 3 : 100 }, (_, i) => ({ createdAt: "2026-12-01T00:00:00Z", leaderboardRun: { replayHash: i === 1 ? undefined : hash(skip ? 98 + i : i) } })) };
  };
  const { runs: all, unread } = await listed({ me: 7, get });
  assert.equal(asked.length, 2);
  assert.ok(asked.every((u) => /^https:\/\/api\.momentum-mod\.org\/v1\/runs\?userID=7&.*isPB=true/.test(u)));
  assert.equal(all.length, 100); // 99 of the first page, and #100 (98 twice, and one without a file)
  let none = {}, time = 1e9;
  const b = new Betas({ me: 7, get, now: () => time, wait: async () => {}, kept: { get: () => none, set: (d) => (none = d) } }), five = { id: 5, map: "surf_five" }, betas = [five, { id: 6, map: "surf_six" }, { id: 8, map: "surf_eight" }];
  const [more, same] = await Promise.all([listed({ me: 7, get, betas: () => b.runs(betas, []) }), b.runs(betas, [])]);
  assert.equal(asked.filter((u) => /mapID=8&/.test(u)).length, 1, "two at once share the answer");
  assert.deepEqual([same.runs.map((r) => r.map), same.failed, none], [["surf_five", "surf_five"], 1, { 8: 1e9 }]);
  assert.deepEqual([...same.asked], [5, 6, 8]);
  // nothing on it: left alone for an hour, unless it's one I've finished since
  await b.runs(betas, []);
  assert.equal(asked.filter((u) => /mapID=8&/.test(u)).length, 1);
  await b.runs(betas, [{ id: 8, map: "surf_eight" }]);
  time += 3600001;
  await b.runs(betas, []);
  assert.equal(asked.filter((u) => /mapID=8&/.test(u)).length, 3);
  // one that's hidden since can never be read: that's no failure. One that answers the third time isn't either
  const odd = await b.runs([], [{ id: 9, map: "surf_hidden" }, { id: 10, map: "surf_ten" }]);
  assert.deepEqual([odd.failed, odd.why, odd.runs.map((r) => r.map)], [0, null, ["surf_ten", "surf_ten"]]);
  hiccups = 3;
  const bad = await b.runs([], [{ id: 10, map: "surf_ten" }]);
  assert.deepEqual([bad.failed, bad.why, same.why], [1, "momentum mod answered 502", "no answer from momentum mod"]);
  assert.deepEqual([unread, more.unread, more.runs.length, more.runs.at(-1).hash], [0, 1, 1, hash("beta")]);
  assert.equal(all[0].date, Date.parse("2026-12-01T00:00:00Z"));
});

test("downloading: only from momentum, the ones that aren't here yet, whole files only, and older ones stay", async () => {
  const dir = temp(), at = join(dir, "replays"), files = new Map([10, 20, 30].map((time) => { const b = mtv({ time, date: 1e12 + time, steam: ME }); return [sha(b), b]; })), [a, b, c] = files.keys(), asked = [];
  let runs = [a, b, "f".repeat(40)].map((hash) => ({ hash, date: 1e12 })), broken = true, told = 0;
  const g = new Grab({ dir: at, list: async (part) => ({ runs: part === "betas" ? runs.slice(1, 2) : runs, unread: part === "betas" ? 1 : 0 }), wait: async () => {}, done: () => told++, fetch: async (url) => {
    asked.push(url);
    const hash = url.split("/").at(-1);
    if (!files.has(hash)) return new Response(null, { status: 404 });
    return new Response(hash === b && broken ? files.get(hash).subarray(0, 50) : files.get(hash));
  } });
  await g.start();
  assert.deepEqual(await g.view(), { busy: false, have: 1, inGame: 0, all: 3, got: 1, there: 0, gone: 1, failed: 1, unread: 1, looking: null });
  assert.equal(statSync(join(at, `${a}.mtv`)).mtimeMs, 1e12);
  assert.ok(asked.every((u) => u.startsWith("https://cdn.momentum-mod.org/runs/")));
  // a was beaten by c since: it stays
  broken = false;
  runs = [b, c].map((hash) => ({ hash, date: 1e12 }));
  writeFileSync(join(at, "x.mtv.1.part"), "half");
  asked.length = 0;
  await g.start();
  assert.deepEqual(readdirSync(at).sort(), [a, b, c].map((h) => `${h}.mtv`).sort());
  await g.start();
  assert.deepEqual([asked.length, told, (await g.view()).there], [2, 2, 2]); // (one that's in both lists counts once)
  g.list = async () => { throw new Error("offline"); };
  await g.start();
  assert.equal((await g.view()).error, "offline");
  // stopped before the end
  runs = Array.from({ length: 50 }, (_, i) => ({ hash: sha(`n${i}`), date: 1 }));
  g.list = async () => ({ runs, unread: 0 });
  g.fetch = async () => (g.stop(), new Response(null, { status: 404 }));
  await g.start();
  assert.equal((await g.view()).stopped, true);
  g.list = () => new Promise(() => {});
  setTimeout(() => g.stop(), 10);
  await g.start();
  assert.equal((await g.view()).stopped, true);
  rmSync(dir, { recursive: true, force: true });
});

test("downloaded replays go in the game's folder when it's there, never over or next to one the game has", async () => {
  const dir = temp(), at = join(dir, "replays"), game = join(dir, "momentum", "momtv"), now = Date.now(), ran = [];
  const files = new Map([[10, now], [20, 2e12], [30, 3e11]].map(([time, date]) => { const b = mtv({ time, date }); return [sha(b), b]; })), [a, b, c] = files.keys();
  let folder = null, runs = [{ hash: a, date: now - 60000 }];
  const make = (l) => new Grab({ dir: at, game: async () => folder, saved: (r) => l().saved(r), ready: () => l().scan(), list: async (part) => ({ runs: part === "maps" ? runs : [], unread: 0 }), done: () => {}, fetch: async (url) => new Response(files.get(url.split("/").at(-1))) });
  let g;
  const l = new Library({ file: join(dir, "l.json"), own: at, downloaded: (p) => g.has(p), folder: async () => folder, me: () => ME, ran: (r) => ran.push(r), now: () => Date.now() + 10000 });
  g = make(() => l);
  await l.scan();
  // no game: in the app's folder
  await g.start();
  assert.deepEqual([readdirSync(at), await g.folder()], [[`${a}.mtv`], at]);
  // the game's there now, and has saved run b itself: a goes over, c goes there, b stays apart
  mkdirSync(game, { recursive: true });
  folder = game;
  writeFileSync(join(game, "mine.mtv"), files.get(b));
  writeFileSync(join(game, "x.part"), "not ours");
  writeFileSync(join(game, `${c}.mtv.00000000.part`), "half");
  runs = [a, b, c].map((hash) => ({ hash, date: now - 60000 }));
  await g.start();
  assert.deepEqual(readdirSync(game).sort(), [`${a}.mtv`, `${c}.mtv`, "mine.mtv", "x.part"].sort());
  assert.deepEqual(readdirSync(at).filter((f) => /mtv/.test(f)), [`${b}.mtv`]);
  const v = await g.view();
  assert.deepEqual([v.have, v.inGame, v.got, v.there, v.apart, await g.folder()], [3, 2, 2, 1, undefined, game]);
  assert.equal(Math.round(statSync(join(game, `${a}.mtv`)).mtimeMs), now - 60000);
  // each run once, and none of them is one I've just done: also after the app was closed
  await l.scan();
  assert.deepEqual(l.runs.map((r) => [r.time, r.own]).sort((x, y) => x[0] - y[0]), [[10, true], [20, false], [30, true]]);
  assert.equal(ran.length, 0);
  assert.equal(make(() => l).has(join(game, `${a}.mtv`)), true);
  await g.start();
  assert.deepEqual([(await g.view()).got, (await g.view()).there], [0, 3]);
  // it can't be written to: they stay in the app's
  rmSync(game, { recursive: true });
  writeFileSync(game, "a file");
  await g.start();
  assert.deepEqual([(await g.view()).apart, (await g.view()).have], [true, 3]);
  l.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("downloaded replays are runs of mine like the game's: also without the game, once each, and never just done", async () => {
  const dir = temp(), own = join(dir, "replays"), game = join(dir, "momentum", "momtv"), ran = [], now = Date.now();
  mkdirSync(own);
  mkdirSync(game, { recursive: true });
  let folder = null;
  const l = new Library({ file: join(dir, "l.json"), own, folder: async () => folder, me: () => ME, ran: (r) => ran.push(r), now: () => Date.now() + 10000 });
  await l.scan();
  const both = mtv({ time: 40, date: now });
  writeFileSync(join(own, "a.mtv"), both);
  writeFileSync(join(own, "b.mtv"), mtv({ time: 60, date: 5000 }));
  await l.scan();
  assert.deepEqual(l.runs.map((r) => [r.time, r.mine, r.own]), [[40, true, true], [60, true, true]]);
  assert.equal(ran.length, 0);
  const { id } = l.runs[0];
  folder = game;
  writeFileSync(join(game, "same.mtv"), both);
  await l.scan();
  assert.deepEqual(l.runs.map((r) => [r.time, r.own]), [[40, false], [60, true]]);
  assert.equal(l.find(id).time, 40);
  l.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("what's kept: times as numbers, every run, and the points of every day that's known", () => {
  const mine = { stats: { level: 3 }, pending: 2, wrPending: 1, points: { by: { mm: { total: 9, history: [["2026-12-03", 9]] } } } };
  const every = { maps: [{ map: "surf_a", mapID: 4, tier: 2, status: "beta", time: "1:02.500", rank: 1, total: 3, group: null, wrDiff: null, date: 8, pointsBy: { mm: 9 }, image: "x" }] };
  const d = shot({ runs: [{ id: 1, map: "surf_a", track: "s2", time: 5, date: 6 }], betas: [{ id: 2, map: "surf_b", trackType: 2, trackNum: 1, style: 0, time: 7, createdAt: "1970-01-01T00:00:00.009Z" }, { id: 3, map: "surf_b", trackType: 0, style: 4, time: 7, createdAt: "1970-01-01T00:00:00.009Z" }], mine, every, old: { points: { by: { mm: { history: [["2026-12-01", 1], ["2026-12-03", 2]] } } } } });
  assert.deepEqual(d.maps, [{ id: 4, map: "surf_a", tier: 2, status: "beta", time: 62.5, rank: 1, total: 3, group: null, wrDiff: null, date: 8, points: { mm: 9 } }]);
  assert.deepEqual([d.pending, d.points.mm, d.runs], [3, { total: 9, history: [["2026-12-01", 1], ["2026-12-03", 9]] }, [[2, "surf_b", "b1", 7, 9], [1, "surf_a", "s2", 5, 6]]]);
  assert.throws(() => shot({ runs: [], mine: { error: "offline" }, every }), /offline/);
});

test("brought up to date: nothing that's in it is lost, and a slower time never replaces a faster one", () => {
  const was = snap([map(1, 50), map(2, 40), map(3, 30)], [[1, "surf_1", "main", 50, 1], [2, "surf_2", "main", 40, 2]]);
  const now = snap([map(1, 48, { rank: 3 }), map(2, 45, { rank: 1 }), map(4, 20)], [[3, "surf_1", "main", 48, 3], [2, null, "main", 40, 2]], { points: { mm: { total: 99, history: [["2026-12-02", 99]] } } });
  const d = merged(was, now);
  assert.deepEqual(d.maps.map((m) => [m.id, m.time, m.rank]), [[1, 48, 3], [2, 40, 5], [3, 30, 5], [4, 20, 5]]);
  assert.deepEqual(d.runs.map((r) => [r[0], r[1]]), [[3, "surf_1"], [2, "surf_2"], [1, "surf_1"]]);
  assert.deepEqual(d.points.mm, { total: 99, history: [["2026-12-01", 5], ["2026-12-02", 99]] });
  // (places that aren't known right now, and points of only some maps)
  const some = merged(was, snap([map(1, 50, { rank: null })], [], { pending: 5, points: { mm: { total: 1, history: [["2026-12-02", 1]] } } }));
  assert.deepEqual([some.maps[0].rank, some.points.mm.total, some.points.mm.history.length, some.pending], [5, 30, 1, 0]);
});

test("backups: a new one next to the old, or the old one updated, and after the wipe it's left alone", async () => {
  const dir = temp(), at = join(dir, "before 1.0"), day = new Date(2026, 11, 25, 12).getTime();
  let now = snap([map(1, 50), map(2, 40)], some(4)), me = { id: 7, alias: "bob" }, time = day;
  const b = new Before({ dir: at, shot: async () => now, me: () => me, now: () => time++ });
  assert.deepEqual(await b.list(), []);
  const one = await b.make();
  assert.equal(one, "momentum stats 2026-12-25.json");
  now = snap([map(1, 49), map(2, 40)], some(5));
  assert.equal(await b.make(one), one);
  const two = await b.make();
  assert.deepEqual((await b.list()).map((x) => [x.name, x.maps, x.runs, x.updated > x.made]), [[two, 2, 5, false], [one, 2, 5, true]]);
  // the wipe
  const kept = readFileSync(join(at, one), "utf8");
  now = snap([map(1, 70)], some(1, 100));
  assert.ok(wiped(JSON.parse(kept), now));
  await assert.rejects(b.make(one), /wipe has probably happened/);
  assert.equal(readFileSync(join(at, one), "utf8"), kept);
  assert.equal((await b.read(await b.make())).maps[0].time, 70);
  now = snap([], []);
  await assert.rejects(b.make(), /nothing to back up/);
  // somebody else, a damaged one, and names that aren't one
  me = { id: 8, alias: "al" };
  await assert.rejects(b.make(one), /bob's/);
  writeFileSync(join(at, two), "{");
  assert.match((await b.list()).find((x) => x.name === two).damaged, /damaged/);
  await assert.rejects(b.read("../settings.json"), /no such/);
  assert.throws(() => b.path("../settings.json"), /no such/);
  me = null;
  await assert.rejects(b.make(), /who you are/);
  rmSync(dir, { recursive: true, force: true });
});

test("a backup from a file: put with the others under its own day, once, and only when it is one", async () => {
  const dir = temp(), at = join(dir, "here"), day = new Date(2026, 11, 26, 12).getTime(), put = (name, d) => (writeFileSync(join(dir, name), typeof d === "string" ? d : JSON.stringify(d)), join(dir, name));
  const b = new Before({ dir: at, shot: async () => snap([map(1, 50)], some(1)), me: () => ({ id: 7, alias: "bob" }), now: () => day });
  const other = { type: "surf-before-1.0", version: 1, who: { id: 8, alias: "al" }, made: day - 86400000, updated: day - 86400000, ...snap([map(1, 60)], some(2)) };
  const mine = await b.make(), file = put("from al.json", other);
  assert.deepEqual(await b.load(file), { name: "momentum stats 2026-12-25.json", there: false });
  assert.deepEqual(await b.load(file), { name: "momentum stats 2026-12-25.json", there: true });
  // another of that day, and one with a name that's taken
  assert.equal((await b.load(put("x.json", { ...other, updated: day }))).name, "momentum stats 2026-12-25 2.json");
  assert.equal((await b.load(put(mine, { ...other, made: day + 1 }))).name, "momentum stats 2026-12-26 2.json");
  assert.equal((await b.read(mine)).who.id, 7);
  const before = readdirSync(at);
  await assert.rejects(b.load(put("a.json", "{")), /isn't a backup of your stats/);
  await assert.rejects(b.load(put("a.json", { type: "surf-backup" })), /app's settings/);
  await assert.rejects(b.load(put("a.json", { ...other, version: 2 })), /newer version/);
  for (const bad of [{ who: null }, { maps: [{}] }, { runs: [null] }, { points: null }, { made: "x" }]) await assert.rejects(b.load(put("a.json", { ...other, ...bad })), /damaged/);
  assert.deepEqual(readdirSync(at), before);
  rmSync(dir, { recursive: true, force: true });
});

test("a hundred backups, and none of them goes for a new one", async () => {
  const dir = temp(), at = join(dir, "here"), day = new Date(2026, 11, 26, 12).getTime();
  let time = day, asked = 0;
  const b = new Before({ dir: at, shot: async () => (asked++, snap([map(1, 50)], some(1))), me: () => ({ id: 7, alias: "bob" }), now: () => time++ });
  for (let i = 0; i < LIMIT; i++) await b.make();
  const names = readdirSync(at).sort(), first = "momentum stats 2026-12-26.json", copy = join(dir, "copy.json"), text = readFileSync(join(at, first), "utf8");
  assert.equal(names.length, 100);
  await assert.rejects(b.make(), /100 backups already.*delete one/);
  assert.equal(asked, 100); // (said before momentum mod is asked)
  writeFileSync(copy, text);
  assert.deepEqual(await b.load(copy), { name: first, there: true });
  writeFileSync(copy, JSON.stringify({ ...JSON.parse(text), made: 5 }));
  await assert.rejects(b.load(copy), /delete one/);
  assert.deepEqual(readdirSync(at).sort(), names);
  // the ones there are can still be updated, and with one gone there's room
  assert.equal(await b.make(first), first);
  rmSync(join(at, names[5]));
  assert.equal(await b.make(), names[5]);
  rmSync(dir, { recursive: true, force: true });
});

test("two backups next to each other, and old me against new me once the wipe is in between", () => {
  const keys = (c) => Object.fromEntries(lists(c).map(([k, , rows]) => [k, rows.map((m) => m.map)]));
  const a = snap([map(1, 50), map(2, 40), map(3, 30), map(4, 20)], some(6)), b = snap([map(1, 48, { rank: 3 }), map(2, 40, { rank: 9 }), map(3, 30), map(4, 20), map(5, 60)], some(8));
  const c = compare(a, b);
  assert.deepEqual([c.wiped, c.runs, keys(c)], [false, 2, { pb: ["surf_1"], new: ["surf_5"], up: ["surf_1"], down: ["surf_2"] }]);
  assert.deepEqual(keys(compare(a, a)), {});
  // points: what each has, or, when one of them hasn't any in momentum v2, both worked out from the places
  assert.deepEqual(pointsOf(a, b, "mm"), { from: 40, to: 50, about: false });
  const v2 = pointsOf({ ...a, points: { mm: {}, mm2: { total: 9999 } } }, b, "mm2");
  assert.ok(v2.about && v2.from > 0 && v2.from < 9999 && v2.to > v2.from);
  // the wipe: also when I've played a lot since, as none of the runs are the same
  const after = snap([map(1, 49), map(2, 41), map(3, 30), map(6, 9)], some(20, 100)), w = compare(a, after);
  assert.equal(w.wiped, true);
  assert.deepEqual(keys(w), { beaten: ["surf_1"], close: ["surf_3", "surf_2"], gone: ["surf_4"], new: ["surf_6"] });
  assert.equal(wiped(snap([], []), a), false);
});

test("pressed while it's at one already: the same one, or after it, and never refused", async () => {
  const dir = temp(), at = join(dir, "here"), tick = () => new Promise((r) => setTimeout(r, 20)), asked = [];
  let time = new Date(2026, 11, 25, 12).getTime();
  const b = new Before({ dir: at, shot: (quiet = false) => new Promise((done, fail) => asked.push({ quiet, done: () => done(snap([map(1, 50)], some(asked.length))), fail })), me: () => ({ id: 7, alias: "bob" }), now: () => time++ });
  // the page left and opened again: it knows about it, and a second press is that one
  const one = b.make(), again = b.make(), waits = b.wait();
  await tick();
  assert.deepEqual([asked.length, b.doing.what, b.doing.update], [1, "make", null]);
  asked[0].done();
  const name = await one;
  assert.deepEqual([await again, await waits, b.doing, await b.wait(), (await b.list()).length], [name, name, null, null, 1]);
  // another one waits for it, also when it goes wrong
  const update = b.make(name), next = b.make();
  await tick();
  assert.equal(asked.length, 2);
  const broke = assert.rejects(update, /no answer/), told = assert.rejects(b.wait(), /no answer/);
  asked[1].fail(new Error("no answer"));
  await Promise.all([broke, told]);
  await tick();
  asked[2].done();
  assert.equal(await next, "momentum stats 2026-12-25 2.json");
  // one that's being made by itself will do, unless there was nothing to make
  time += 8 * 86400000;
  const auto = b.auto("week");
  await tick();
  const mine = b.make();
  assert.deepEqual([b.doing.what, asked[3].quiet], ["auto", true]);
  asked[3].done();
  assert.deepEqual([await auto, await mine, (await b.list()).length, asked.length], ["momentum stats 2027-01-02.json", "momentum stats 2027-01-02.json", 3, 4]);
  rmSync(dir, { recursive: true, force: true });
});

test("one by itself: when the last is a week old and I've played since, and never instead of another", async () => {
  const dir = temp(), at = join(dir, "here"), DAY = 86400000;
  let time = new Date(2026, 11, 1, 12).getTime(), now = snap([map(1, 50)], some(1)), me = { id: 7, alias: "bob" }, asked = [];
  const b = new Before({ dir: at, shot: async (quiet = false) => (asked.push(quiet), now), me: () => me, now: () => time });
  assert.equal(await b.auto("off"), null);
  // (my places aren't in yet: waits, but not for long)
  now = { ...now, pending: 5 };
  assert.equal(await b.auto("week"), null);
  time += 3 * 3600000;
  assert.equal(await b.auto("week"), "momentum stats 2026-12-01.json");
  assert.deepEqual(asked, [true, true]);
  now = snap([map(1, 50)], some(1));
  time += 6 * DAY;
  assert.equal(await b.auto("week"), null);
  // a week on: nothing new, and then there is
  time += 2 * DAY;
  assert.equal(await b.auto("week"), null);
  now = snap([map(1, 49)], some(2));
  assert.equal(await b.auto("week"), null); // (looked just now)
  time += DAY;
  assert.equal(await b.auto("month"), null);
  assert.equal(await b.auto("week"), "momentum stats 2026-12-10.json");
  assert.equal((await b.list()).length, 2);
  // after the wipe it's a new one as well, and the old ones stay
  now = snap([map(1, 90)], some(1, 500));
  time += 8 * DAY;
  assert.equal(await b.auto("week"), "momentum stats 2026-12-18.json");
  assert.equal((await b.read("momentum stats 2026-12-10.json")).maps[0].time, 49);
  // me right now: asked once for a few minutes, and nothing is kept
  asked = [];
  assert.equal((await b.peek()).maps[0].time, 90);
  assert.equal((await b.peek()).who.alias, "bob");
  assert.equal(asked.length, 1);
  assert.equal((await b.list()).length, 3);
  me = null;
  assert.equal(await b.auto("week"), null);
  rmSync(dir, { recursive: true, force: true });
});

test("with every map ranked, my stats don't say the rest are being filled in", () => {
  const text = readFileSync(new URL("../site/public/surf.js", import.meta.url), "utf8"), says = [...text.matchAll(/maps ranked(?: so far)?, (\$\{(\w+)\.(\w+) < \w+\.(\w+) \? [^}]*\})/g)];
  assert.equal(says.length, 3);
  assert.doesNotMatch(text, /maps ranked(?: so far)?, the rest/);
  for (const [, part, d, from, of] of says) {
    const say = (a, b) => new Function(d, `return \`${part}\``)({ [from]: a, [of]: b });
    assert.deepEqual([say(157, 157), say(150, 157)], ["still checking the last ones", "the rest are being filled in"]);
  }
});
