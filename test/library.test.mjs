import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { open } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clock } from "../src/clock.js";
import { Library, readRun, same } from "../src/library.js";
import { recap } from "../src/recap.js";
import { gainIn, isTonight, long, pick, pickFrom, session, sessions } from "../src/session.js";

const ME = "76561197960265733", HOUR = 3600000;
// the start of a replay file, as the game writes it (no movement: that's only read by the viewer)
export function mtv({ map = "surf_a", time = 50, date = Date.now(), steam = ME, player = "me", splits = [10, 30], staged = true, mode = 1, track = [0, 1] } = {}) {
  const json = JSON.stringify({ segments: staged ? [0, ...splits].map((t) => ({ subsegments: [{ timeReached: t, minorNum: 1 }] })) : [{ subsegments: [0, ...splits].map((t, i) => ({ timeReached: t, minorNum: i + 1 })) }] });
  const b = Buffer.alloc(199 + json.length + 1 + 40);
  b.write("MMTV", 0, "latin1");
  b.writeInt32LE(2, 4);
  b.writeBigInt64LE(BigInt(date), 8);
  b.write(map, 16);
  b[121] = mode;
  b.writeFloatLE(0.015, 123);
  b.writeBigUInt64LE(BigInt(steam), 127);
  b.write(player, 135);
  [b[167], b[168]] = track;
  b.writeDoubleLE(time, 169);
  b.writeInt32LE(json.length + 1, 195);
  b.write(json, 199);
  return b;
}
const rig = () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-lib-")), at = join(dir, "momentum", "replays"), ran = [];
  mkdirSync(join(dir, "momentum", "momtv", "deep"), { recursive: true });
  mkdirSync(at);
  const make = () => new Library({ file: join(dir, "library.json"), folder: async () => at, me: () => ME, ran: (r) => ran.push(r) });
  // (written a while ago, so it isn't taken for one still being written)
  const put = (name, run) => {
    const path = join(dir, "momentum", name), then = new Date(Date.now() - 10000);
    writeFileSync(path, Buffer.isBuffer(run) ? run : mtv(run));
    utimesSync(path, then, then);
    return path;
  };
  return { dir, ran, make, put };
};

test("library: both of the game's folders, only surf, and what isn't a replay is left out", async () => {
  const { dir, make, put } = rig(), l = make();
  put("replays/a.mtv", { time: 50, date: 1000 });
  put("momtv/deep/b.MTV", { map: "surf_B", time: 40, date: 3000, steam: "76561197960265999", player: "bob", track: [2, 3] });
  put("momtv/bhop.mtv", { mode: 2 });
  put("momtv/broken.mtv", Buffer.from("MMTV nothing"));
  put("momtv/notes.txt", Buffer.from("x"));
  await l.scan();
  assert.deepEqual(l.runs.map((r) => [r.map, r.track, r.time, r.mine, r.player]), [["surf_b", "b3", 40, false, "bob"], ["surf_a", "main", 50, true, "me"]]);
  assert.equal((await l.read(l.runs[1].id)).toString("latin1", 0, 4), "MMTV");
  // the next start knows them already
  assert.equal(make().runs.length, 2);
  l.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("library: one that can't be read right now is read the next time, also when an older version gave up on it", async () => {
  const { dir, ran, make, put } = rig(), l = make();
  const run = { time: 50, date: Date.now() - 20000 };
  await l.scan();
  // (another program has the file for itself)
  const path = put("replays/a.mtv", run), real = Object.getPrototypeOf(await open(path, "r").then(async (f) => (await f.close(), f))), { read } = real;
  real.read = () => Promise.reject(Object.assign(new Error("EBUSY: resource busy or locked, read"), { code: "EBUSY", syscall: "read" }));
  try {
    await assert.rejects(readRun(path), /EBUSY/);
    await l.scan();
  } finally {
    real.read = read;
  }
  assert.deepEqual([l.runs.length, ran.length], [0, 0]);
  await l.scan();
  assert.deepEqual([l.runs.map((r) => r.time), ran.length], [[50], 1]);
  const file = join(dir, "library.json");
  writeFileSync(file, JSON.stringify(JSON.parse(readFileSync(file, "utf8")).map(([p, k]) => [p, { ...k, run: null }])));
  const next = make();
  await next.scan();
  assert.equal(next.runs.length, 1);
  for (const x of [l, next]) x.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("library: only a run of mine that's just been saved is told about, once", async () => {
  const { dir, make, put, ran } = rig(), l = make(), now = Date.now();
  put("replays/old.mtv", { time: 50, date: now - 60000 });
  await l.scan();
  assert.equal(ran.length, 0, "what was there at the start isn't new");
  put("replays/new.mtv", { time: 49, date: now });
  put("replays/theirs.mtv", { time: 45, date: now, steam: "76561197960265999" });
  put("replays/long-ago.mtv", { time: 44, date: now - 48 * HOUR });
  await l.scan();
  assert.deepEqual(ran.map((r) => r.time), [49]);
  put("momtv/again.mtv", { time: 49, date: now });
  await l.scan();
  assert.equal(ran.length, 1);
  assert.equal(l.before(ran[0]).time, 44);
  l.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("library: a run that's saved while the folder is being looked at is seen right after", async () => {
  const { dir, make, put, ran } = rig(), l = make();
  await l.scan();
  put("replays/a.mtv", { time: 50 });
  l.changed = () => {
    l.changed = () => {};
    put("replays/b.mtv", { time: 49 });
    l.soon(0);
    for (const at = Date.now(); Date.now() - at < 5; ); // (so it's due before this look is done)
  };
  await l.scan();
  // (on a Mac the folder's own notice can come after that, and starts the wait of a second and a half over)
  for (let i = 0; i < 500 && ran.length < 2; i++) await new Promise((r) => setTimeout(r, 10));
  assert.deepEqual(ran.map((r) => r.time), [50, 49]);
  l.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("library: half a file is read again once it's whole", async () => {
  const { dir, make, put, ran } = rig(), l = make(), whole = mtv({ time: 33 });
  await l.scan();
  put("replays/x.mtv", whole.subarray(0, 210));
  await l.scan();
  assert.equal(l.runs.length, 0);
  put("replays/x.mtv", whole);
  await l.scan();
  assert.equal(ran.length, 1);
  assert.equal(await readRun(join(dir, "nothing.mtv")).catch(() => null), null);
  l.stop();
  rmSync(dir, { recursive: true, force: true });
});

test("the same run in two files", () => {
  const r = { map: "m", track: "main", time: 50, date: 1e12 };
  assert.ok(same(r, { ...r, time: 50.0001, date: 1e12 + 1000 }));
  assert.ok(!same(r, { ...r, time: 50.01 }));
  assert.ok(!same(r, { ...r, date: 1e12 + HOUR }));
});

const run = (time, ...at) => ({ time, points: [0, ...at].map((t, i) => ({ stage: i + 1, cp: 1, label: i ? `stage ${i + 1}` : "start", time: t })) });
test("recap: what each stage cost, and the worst one", () => {
  const d = recap(run(60, 20, 45), { pb: run(58, 19, 41), wr: run(50, 12, 35) });
  assert.deepEqual(d.rows.map((r) => [r.label, r.from, r.to, r.secs, r.pb, r.wr]), [["stage 1", 0, 20, 20, 1, 8], ["stage 2", 20, 45, 25, 3, 2], ["stage 3", 45, 60, 15, -2, 0]]);
  assert.deepEqual([d.pb, d.wr], [2, 10]);
  assert.deepEqual(d.worst, { i: 1, vs: "pb", lost: 3 });
  // a new pb: what's left to the record
  assert.deepEqual(recap(run(57, 20, 45), { pb: run(58, 19, 41), wr: run(50, 12, 35) }).worst, { i: 0, vs: "wr", lost: 8 });
  // nothing to compare with, or a run whose stages aren't all there
  assert.equal(recap(run(60, 20, 45)).worst, null);
  assert.deepEqual(recap(run(60, 20, 45), { wr: run(50, 12) }).rows.map((r) => r.wr), [8, null, null]);
});
test("recap: linear maps go by checkpoint, and a run without any is one part", () => {
  const linear = (time, ...at) => ({ time, points: [0, ...at].map((t, i) => ({ stage: 1, cp: i + 1, label: i ? `cp ${i}` : "start", time: t })) });
  assert.deepEqual(recap(linear(30, 10), { wr: linear(25, 9) }).rows.map((r) => [r.label, r.wr]), [["to cp 1", 1], ["to the finish", 4]]);
  assert.deepEqual(recap(linear(30), { wr: linear(25) }).rows.map((r) => [r.label, r.from, r.to]), [["the whole run", 0, 30]]);
});

test("session: from the last run back to the first long break", () => {
  const T = 1e12, r = (map, h) => ({ map, time: 60, date: T - h * HOUR }), p = (game, map, h, gain) => ({ game, map, time: "1:00.000", date: T - h * HOUR, gain });
  const s = session([r("surf_a", 1), r("surf_a", 2), r("surf_b", 9)], [p("momentum", "surf_a", 1, 50), p("ksf", "surf_c", 4, null), p("momentum", "surf_d", 20, 10)], T);
  assert.deepEqual(s.maps, [{ map: "surf_a", runs: 2, pbs: 1 }, { map: "surf_c", runs: 0, pbs: 1 }]);
  assert.deepEqual([s.runs, s.pbs.length, s.points.momentum, s.points.ksf], [2, 2, 50, null]);
  assert.equal(s.to - s.from, 3 * HOUR + 60000);
  assert.ok(isTonight(s, T) && !isTonight(s, T + 24 * HOUR));
  assert.equal(session([], [], T), null);
  // (the points in the system that's picked)
  const in4 = { pbs: [{ gains: { ksf: 1, mm2: 24 } }, { gains: { ksf: 10 } }, { gains: null }] };
  assert.deepEqual(["ksf", "mm2", "mm"].map((k) => gainIn(in4, k)), [11, 24, null]);
  assert.deepEqual([long(5 * 60000), long(HOUR), long(130 * 60000)], ["5 min", "1 h", "2 h 10 min"]);
});

test("sessions: each game has its own last one, and the replays are momentum's", () => {
  const T = 1e12, r = (map, h) => ({ map, time: 60, date: T - h * HOUR }), p = (game, map, h) => ({ game, map, time: "1:00.000", date: T - h * HOUR, gain: 5 });
  const s = sessions([r("surf_a", 30)], [p("momentum", "surf_a", 30), p("ksf", "surf_c", 1), p("ksf", "surf_d", 29)], T);
  assert.deepEqual([s.momentum.maps, s.momentum.points], [[{ map: "surf_a", runs: 1, pbs: 1 }], { momentum: 5, ksf: null }]);
  assert.deepEqual([s.ksf.maps, s.ksf.runs], [[{ map: "surf_c", runs: 0, pbs: 1 }], 0]);
  assert.deepEqual(sessions([], [p("ksf", "surf_c", 1)], T).momentum, null);
  assert.equal(sessions([r("surf_a", 1)], [], T).ksf, null);
});

test("tonight's list: some of each kind, every map once, and another one is different", () => {
  const l = (k, n) => Array.from({ length: n }, (_, i) => ({ map: `surf_${k}${i}`, why: k }));
  const from = { goals: [{ map: "surf_n0", why: "goal" }], almost: l("a", 6), improve: l("i", 6), next: l("n", 6) };
  const one = pick(from), two = pick(from, 1);
  assert.deepEqual(one.map((x) => x.map), ["surf_n0", "surf_a0", "surf_i0", "surf_n1", "surf_a1"]);
  assert.equal(new Set(two.map((x) => x.map)).size, 5);
  assert.notDeepEqual(one, two);
  assert.equal(pick({ ...from, other: l("o", 3) })[1].map, "surf_o0");
  assert.deepEqual(pick({}), []);
  assert.equal(pick({ next: l("n", 2) }).length, 2);
});

test("tonight's list from both games: they take turns, no map twice, and one fills in for the other", () => {
  const l = (game, n) => ({ next: Array.from({ length: n }, (_, i) => ({ map: `surf_${game[0]}${i}`, game })) });
  assert.deepEqual(pickFrom({ momentum: l("momentum", 9), ksf: l("ksf", 9) }).map((x) => x.map), ["surf_m0", "surf_k0", "surf_m1", "surf_k1", "surf_m2"]);
  assert.deepEqual(pickFrom({ ksf: l("ksf", 9) }).map((x) => x.game), Array(5).fill("ksf"));
  assert.deepEqual(pickFrom({ momentum: l("momentum", 9), ksf: {} }).length, 5);
  assert.deepEqual(pickFrom({ momentum: { next: [{ map: "surf_a", game: "momentum" }] }, ksf: { next: [{ map: "Surf_A", game: "ksf" }] } }).length, 1);
  assert.deepEqual(pickFrom({ momentum: {}, ksf: {} }), []);
});

test("the list of runs is made once, and again when something in it or whose it is changed", async () => {
  const { make, put, dir } = rig(), lib = make();
  let me = ME;
  lib.me = () => me;
  put("momtv/one.mtv", { time: 50 });
  await lib.scan();
  const { runs } = lib;
  assert.equal(lib.runs, runs);
  assert.equal(lib.find(runs[0].id), runs[0]);
  assert.equal(lib.find("nope"), null);
  await lib.scan();
  assert.equal(lib.runs, runs, "nothing changed");
  put("momtv/two.mtv", { time: 40 });
  await lib.scan();
  assert.equal(lib.runs.length, 2);
  me = "76561197960265999";
  assert.ok(lib.runs.every((r) => !r.mine));
  rmSync(join(dir, "momentum/momtv/one.mtv"));
  await lib.scan();
  assert.deepEqual(lib.runs.map((r) => r.time), [40]);
});

test("a time as text: rounded before it's cut into minutes", () => {
  for (const [t, text] of [[0, "0.000"], [9.5, "9.500"], [56.74499873165041, "56.745"], [59.99999866, "1:00.000"], [60, "1:00.000"], [83.456, "1:23.456"], [119.9999973, "2:00.000"], [3725.5, "62:05.500"]]) assert.equal(clock(t), text);
});
