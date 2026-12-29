// What came with 1.14.0: who I follow and is on ksf, new records on maps I watch, my level and old pbs, the next times to go
// for, and when a points goal is reached.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Alerts } from "../src/alerts.js";
import { backup, readBackup } from "../src/backup.js";
import { keyOf } from "../src/following.js";
import { ksfLevel, ksfTime, levelAt, levelName, lookUp, oldPbs, onKsf, onMomentum, rankAt, strengths, targets } from "../src/level.js";
import { KsfNow } from "../src/ksf-now.js";
import { Lists } from "../src/lists.js";
import { Mine } from "../src/mine.js";
import { arrival, pace, pointsIn } from "../src/pace.js";
import { ksfRecordsIn, recordsOn } from "../src/records.js";
import { friendsOn } from "../src/servers.js";
import { Worth } from "../src/worth.js";

const DAY = 86400000, MIN = 60000, T = 20000 * DAY;
const settings = (d = {}) => ({ get: (k) => d[k], set: (c) => Object.assign(d, structuredClone(c)), d });
// the site's own ksf code, with its imports where they are here
const site = await (async () => {
  const dir = mkdtempSync(path(tmpdir(), "surf-level-")), at = (f) => pathToFileURL(fileURLToPath(new URL(`../site/public/${f}`, import.meta.url))).href;
  writeFileSync(path(dir, "ksf.mjs"), readFileSync(new URL("../site/public/surf-ksf.js", import.meta.url), "utf8").replace('"/surf-depth.js"', JSON.stringify(at("surf-depth.js"))));
  try {
    return await import(pathToFileURL(path(dir, "ksf.mjs")).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
})();

const player = (steam, name, secs = 600) => `{"player_id":1,"steamid":"${steam}","playername":"${name}","rank":1,"timeconnected":${secs},"zone":1}`;
const server = (id, map, players, name = "EU") => `{"serverID":${id},"name":"${name}","ip":"1.2.3.4","port":${27000 + id},"map":"${map}","isLinear":true,"tier":2,"cp_count":4,"time_left":900,"updated":${T / 1000},"playerCount":${players.length},"private":false,"players":[${players}]}`;
const BOB = { steam: "76561197960265733", name: "bob" }, ANN = { steam: "76561197960265735", name: "ann" }; // STEAM_0:1:2, STEAM_0:1:3

test("ksf's servers: the players followed who are on one", () => {
  const text = [server(1, "surf_a", [player("STEAM_0:1:9", "x"), player("STEAM_1:1:2", "b}{ob", 1500)]), server(2, "surf_b", [player("STEAM_0:1:3", "ann", 30)])].join();
  assert.deepEqual(friendsOn(text, [BOB, ANN, { id: 5, name: "no steam" }], keyOf, T).map((f) => [f.who, f.map, f.address, f.minutes, f.players]), [["bob", "surf_a", "1.2.3.4:27001", 25, 2], ["ann", "surf_b", "1.2.3.4:27002", 0, 1]]);
  assert.deepEqual(friendsOn(text, [], keyOf, T), []);
});

const rig = (d = {}) => {
  const s = settings({ me: { id: 1, steam: "76561197960265999" }, told: {}, alerts: {}, ...d }), said = [], world = { page: "", people: [BOB, ANN], records: {}, asked: [], boards: {} };
  let now = T;
  const lists = new Lists({ settings: s });
  const a = new Alerts({
    settings: s, lists, now: () => now, tell: (x) => said.push(x), following: { get people() { return world.people; } }, online: async () => world.page,
    records: async (maps) => (world.asked.push(maps), Object.fromEntries(["momentum", "ksf"].map((g) => [g, Object.fromEntries(maps[g].map((m) => [m, world.records[`${g} ${m}`] || null]))]))),
    ask: async (p) => ({ rows: world.boards[/ksf-board=([\w.]+)/.exec(p)[1]] || [] }),
  });
  return { a, s, said, world, lists, later: (ms) => (now += ms) };
};

test("alerts: somebody I follow gets on ksf, once a visit, and not when I'm there too", async () => {
  const { a, said, world, later, s } = rig();
  world.page = server(1, "surf_a", [player("STEAM_0:1:2", "bob")]);
  await a.friends();
  await a.friends();
  assert.deepEqual(said, [{ kind: "friends", title: "bob is on ksf", body: "surf_a (t2) on EU · 1 player", open: "/surf?following", join: "1.2.3.4:27001" }]);
  // off it for a moment (the map changed), or on another server
  later(10 * MIN);
  world.page = server(2, "surf_b", [player("STEAM_0:1:2", "bob")]);
  await a.friends();
  later(50 * MIN);
  world.page = server(2, "surf_b", []);
  await a.friends();
  assert.equal(said.length, 1);
  world.page = server(3, "surf_b", [player("STEAM_0:1:2", "bob")], "Top 100");
  await a.friends();
  assert.deepEqual([said.length, said[1].join], [2, undefined], "a server I can't get on has no button");
  world.page = server(1, "surf_a", [player("STEAM_0:1:3", "ann"), player("STEAM_0:1:135", "me")]);
  await a.friends();
  assert.equal(said.length, 2);
  s.set({ alerts: { friends: false } });
  a.online = () => assert.fail("asked");
  await a.friends();
});

test("the maps I watch: one by one on both games, or a list's on its own", () => {
  const { lists } = rig();
  assert.deepEqual(lists.do({ watch: "mesa", on: true }).watch, ["surf_mesa"]);
  assert.deepEqual(lists.do({ watch: "surf_mesa_fixed", on: true }).watch, ["surf_mesa"], "the same map by its name on ksf");
  assert.match(lists.do({ watch: "<b>", on: true }).error, /isn't a map/);
  const { id } = lists.do({ create: { name: "mine", game: "ksf", maps: ["surf_a", "surf_mesa"] } });
  assert.equal(lists.watched.ksf.size, 1);
  lists.do({ id, records: true });
  assert.deepEqual([[...lists.watched.momentum], [...lists.watched.ksf]], [[["surf_mesa", null]], [["surf_mesa_fixed", null], ["surf_a", "mine"]]]);
  assert.deepEqual(lists.do({ watch: "surf_mesa_fixed", on: false }).watch, []);
});

test("alerts: a new record on a map I watch, but not mine, and not the one there was", async () => {
  const { a, said, world, s, lists } = rig({ watch: ["surf_a"] });
  world.records = { "momentum surf_a": { time: 50, user: 7, name: "old" }, "ksf surf_a": { time: 48.721 } };
  await a.records();
  await a.records();
  assert.equal(said.length, 0);
  world.records["momentum surf_a"] = { time: 49.5, user: 8, name: "new" };
  world.records["ksf surf_a"] = { time: 48.2 };
  world.boards.surf_a = [{ time: 48.2, player: "dim", steam: "STEAM_0:1:2" }];
  await a.records();
  await a.records();
  assert.deepEqual(said, [
    { kind: "records", title: "new record on surf_a", body: "49.500 by new, 0.5 s faster than the one before\nmomentum mod", open: "/surf/map/surf_a" },
    { kind: "records", title: "new record on surf_a", body: "48.200 by dim, 0.521 s faster than the one before\nksf", open: "/surf?ksf-map=surf_a" },
  ]);
  // mine; one that was taken away; one that couldn't be read
  world.records = { "momentum surf_a": { time: 49, user: 1, name: "me" }, "ksf surf_a": null };
  await a.records();
  world.records["momentum surf_a"] = { time: 51, user: 9, name: "x" };
  await a.records();
  assert.equal(said.length, 2);
  assert.equal(s.d.told.records.ksf.surf_a.time, 48.2);
  // a map that was just added: only that one is looked at, and learned
  lists.do({ watch: "surf_b", on: true });
  world.records["momentum surf_b"] = { time: 10, user: 9, name: "x" };
  world.records["ksf surf_b"] = { time: 11 };
  world.asked = [];
  await a.records({ look: true });
  assert.deepEqual([world.asked, said.length], [[{ momentum: ["surf_b"], ksf: ["surf_b"] }], 2]);
  // one that's added while the others are being looked at: right after
  const ask = a.recordsOn, soon = [];
  a.recordsOn = async (maps, first) => (soon.push([maps.momentum, first]), first && soon.length === 1 && (lists.do({ watch: "surf_c", on: true }), await a.watching()), ask(maps));
  lists.do({ watch: "surf_d", on: true });
  await a.watching();
  assert.deepEqual([soon.length, soon[0], soon[1][1]], [2, [["surf_d"], true], true]);
  assert.ok(soon[1][0].includes("surf_c"));
  for (const m of ["surf_c", "surf_d"]) lists.do({ watch: m, on: false });
  a.recordsOn = ask;
  // one that isn't watched any more is forgotten
  lists.do({ watch: "surf_a", on: false });
  await a.records();
  assert.deepEqual(Object.keys(s.d.told.records.momentum), ["surf_b"]);
});

test("the records now: ksf's from its list of maps, momentum's from the leaderboards", async () => {
  const text = 'x:[{"mapID":1,"name":"surf_A","tier":2,"mappers":[{"name":"surf_no"}],"completions":3,"wrTime":59.235,"b":[{"zoneID":31}]},{"mapID":2,"name":"surf_b","wrTime":0},{"mapID":3,"name":"surf_c","wrTime":12}]';
  assert.deepEqual([...ksfRecordsIn(text)], [["surf_a", 59.235], ["surf_c", 12]]);
  const ids = new Map(), asked = [], get = async (url) => {
    asked.push(url);
    if (url.includes("/9/")) throw new Error("down");
    return { data: [{ time: 40, userID: 5, user: { alias: "bob" } }] };
  };
  const how = { get, ids, idOf: async (m) => ({ surf_a: 4, surf_down: 9 })[m] ?? null, ksfMaps: async () => text };
  const d = await recordsOn({ momentum: ["surf_a", "surf_down", "surf_nowhere"], ksf: ["surf_a", "surf_z"] }, how);
  assert.deepEqual(d, { momentum: { surf_a: { time: 40, user: 5, name: "bob" }, surf_down: null, surf_nowhere: null }, ksf: { surf_a: { time: 59.235 }, surf_z: null } });
  assert.equal(asked.length, 2);
  // (ksf isn't answering: momentum's are still there)
  const half = await recordsOn({ momentum: ["surf_a"], ksf: ["surf_a"] }, { ...how, ksfMaps: async () => { throw new Error("no"); } });
  assert.deepEqual([half.momentum.surf_a.time, half.ksf.surf_a], [40, null]);
});

test("a level: from the place and back, and a better place is always a better one", () => {
  for (const total of [60, 300, 4000, 50000]) {
    let before = -1;
    for (const rank of [1, 5, 10, 11, 30, 60, 200, 900, 3000, 40000].filter((r) => r <= total)) {
      const l = levelAt(rank, total);
      assert.ok(l >= before, `${rank} of ${total}`);
      before = l;
      if (l < 7) assert.ok(Math.abs(rankAt(l, total) - rank) <= Math.max(1, rank * 0.01), `${rank} of ${total}: ${rankAt(l, total)}`);
    }
  }
  assert.deepEqual([levelAt(3, 20), levelAt(null, 500), levelName(0.5), levelName(1), levelName(6.9), levelName(8)], [null, null, "top 10", "g1", "g6", "no group"]);
});

const onK = (time, label, more = {}) => ({ map: "surf_k", tier: 1, linear: true, time, label, fin: 5000, wr: 50, r10: 51, date: T, ...more });
test("a level on ksf: never outside the group ksf says, and the time for a better one is faster", () => {
  const times = [["50.500", "rank 4"], ["52.000", "g1"], ["56.000", "g3"], ["70.000", "g5"], ["90.000", "g6"], ["140.000", "no group"]];
  const levels = times.map(([t, l]) => ksfLevel(onK(t, l), site));
  levels.forEach((l, i) => i && assert.ok(l > levels[i - 1], `${times[i]}: ${levels}`));
  assert.deepEqual(levels.map(levelName), ["top 10", "g1", "g3", "g5", "g6", "no group"]);
  for (const [t, l] of times.slice(2)) {
    const at = ksfTime(onK(t, l), 2.5, site);
    assert.ok(at > 51 && at < Number(t), `${l}: ${at}`);
  }
  assert.equal(ksfLevel(onK("52.000", "g1", { fin: 10 }), site), null);
});

const mm = (i, rank, more = {}) => ({ map: `surf_${i}`, id: i, tier: 1 + (i % 2), kind: "linear", secs: 50, wr: 45, rank, total: 4000, level: levelAt(rank, 4000), label: "g", date: T - i * DAY, ...more });
test("what I'm good at: a kind of map I'm worse on, and what it costs", () => {
  assert.equal(strengths([mm(1, 5)]), null);
  const even = Array.from({ length: 40 }, (_, i) => mm(i, 600 + i * 5, { kind: i % 4 < 2 ? "linear" : "staged" }));
  const same = strengths(even, "mm");
  assert.deepEqual([same.weak, same.strong, same.drop, same.n], [null, null, null, 40]);
  const worse = strengths(even.map((r) => (r.kind === "linear" ? r : { ...r, rank: r.rank * 3, level: levelAt(r.rank * 3, 4000) })), "mm");
  assert.equal(worse.weak.key, "staged");
  assert.ok(worse.weak.cost > 0 && worse.weak.usual > worse.weak.better, JSON.stringify(worse.weak));
  assert.equal(worse.strong.key, "linear");
  assert.deepEqual(worse.groups.map((g) => g.title), ["kind of map", "tier"], "all of them are as long, so that isn't said");
  // (groups get lower with every tier: not something that holds me back, but said)
  const steep = strengths(even.map((r) => (r.tier === 1 ? r : { ...r, rank: r.rank * 3, level: levelAt(r.rank * 3, 4000) })), "mm");
  assert.deepEqual([steep.weak, steep.drop.from.key, steep.drop.to.key], [null, "t1", "t2"]);
});

test("old pbs I'd beat now: older than two months and worse than what I get these days", () => {
  const news = Array.from({ length: 20 }, (_, i) => mm(i, 300)), old = [mm(90, 1500), mm(92, 280), mm(94, 2500), mm(96, 1500, { tier: 7 })];
  const { rows, news: n } = oldPbs([...old, ...news], "mm", T);
  assert.equal(n, 20);
  assert.deepEqual(rows.map((r) => r.map), ["surf_94", "surf_90"], "the most points first, none that's as good, and nothing on a tier there's nothing new to go by");
  assert.ok(rows.every((r) => r.gain > 0 && r.to < r.level));
  assert.equal(oldPbs([...old, ...news.slice(0, 5)], "mm", T).rows.length, 0);
});

test("my pbs on both games in one shape", () => {
  const [a, ...rest] = onMomentum([{ map: "surf_A", mapID: 3, tier: 2, status: null, time: "1:02.500", wrDiff: "2.500", rank: 40, total: 4000, date: 5 }, { map: "surf_beta", status: "beta", time: "10.000", rank: 1, total: 900 }], [{ map: "surf_a", type: "staged" }]);
  assert.deepEqual([a.id, a.secs, a.wr, a.kind, a.label, rest.length], [3, 62.5, 60, "staged", "g1", 0]);
  const k = onKsf({ maps: [onK("56.000", "g3"), { map: "surf_not", tier: 1, time: null }] }, site);
  assert.deepEqual([k.length, k[0].kind, k[0].secs], [1, "linear", 56]);
});

test("the next times to go for: the next group, and the top 10", () => {
  const d = { momentum: { rows: [["wr", 48], ["top 10", 50], ["g1", 51], ["g2", 52], ["g3", null], ["g4", 54]].map(([label, time]) => ({ label, time })) }, ksf: { wr: 50, r10: 51, fin: 5000 } };
  const say = (list) => list.map((t) => [t.name, t.at, t.gap == null ? null : Math.round(t.gap * 1000) / 1000, t.about]);
  assert.deepEqual(say(targets("momentum", d, { secs: 53 })), [["g2", 52, 1, false], ["top 10", 50, 3, false]]);
  assert.deepEqual(say(targets("momentum", d, { secs: 50.5 })), [["top 10", 50, 0.5, false]]);
  assert.deepEqual(say(targets("momentum", d, { secs: 49 })), [["the wr", 48, 1, false]]);
  assert.deepEqual(targets("momentum", d, { secs: 48 }), []);
  assert.deepEqual(say(targets("momentum", d, null)), [["top 10", 50, null, false], ["the wr", 48, null, false]]);
  assert.deepEqual([targets("momentum", null, null), targets("momentum", { momentum: null, ksf: d.ksf }, { secs: 5 }), targets("ksf", { ksf: null }, null, site)], [[], [], []]);
  for (const [secs, label, next] of [[56, "g3", "g2"], [52, "g1", "top 10"], [50.5, "rank 4", "the wr"], [140, "no group", "g6"], [90, "g6", "g5"]]) {
    const all = targets("ksf", d, { secs, label }, site);
    assert.equal(all[0].name, next, label);
    assert.ok(all[0].at < secs && all[0].about === /^g/.test(next));
  }
});

test("when a points goal is reached, going by the last four weeks", () => {
  const now = Date.parse("2026-03-01T12:00:00Z"), day = (n) => new Date(now - n * DAY).toISOString().slice(0, 10);
  const history = [[day(100), 0], [day(30), 1000], [day(29), 1000], [day(10), 1900], [day(0), 2400]];
  assert.ok(Math.abs(pace(history, 2400, now) - 50) < 2);
  assert.match(arrival(history, 2400, 3400, now), /^at this pace \(about (?:49|50) points a day\), around march 2[0-2]$/);
  assert.match(arrival(history, 2400, 20000, now), /around february \d+, 2027$/);
  assert.match(arrival(history, 2400, 2420, now), /in a day or so$/);
  assert.match(arrival(history, 2400, 9e6, now), /more than three years$/);
  assert.match(arrival(history, 900, 3000, now), /no pace to go by/);
  assert.deepEqual([arrival(history, 2400, 2000, now), arrival([[day(2), 5]], 9, 50, now), arrival(null, 9, 50, now)], [null, null, null]);
  const mine = { momentum: { points: { total: 1, by: { mm: { total: 2 } } } } };
  assert.deepEqual([pointsIn(mine, "ksf").total, pointsIn(mine, "mm").total, pointsIn({ momentum: { points: { partial: true } } }, "ksf"), pointsIn(null, "mm")], [1, 2, null, null]);
});

test("the time at a place, from the page of the leaderboard it's on", async () => {
  const asked = [], w = new Worth({ get: async (url) => (asked.push(/take=\d+&skip=\d+/.exec(url)[0]), { totalCount: 150, data: Array.from({ length: 50 }, (_, i) => ({ time: 100 + i })) }) });
  assert.deepEqual([await w.timeAt(1, 101), await w.timeAt(1, 150), await w.timeAt(1, 151)], [100, 149, null]);
  assert.deepEqual(asked, ["take=100&skip=100"]);
});

test("the times at some places: the ones that are in, without waiting for the rest", async () => {
  let slow, n = 0;
  const page = { totalCount: 1, data: [{ time: 7 }] };
  const w = new Worth({ get: (url) => (n++, /\/1\//.test(url) ? Promise.resolve(page) : /\/2\//.test(url) ? new Promise((ok) => (slow = ok)) : Promise.reject(new Error("no"))) });
  const asks = [1, 2, 3].map((id) => ({ id, rank: 1 }));
  assert.deepEqual(await w.timesAt(asks, 10), [7, "late", "failed"]);
  // (what's still on its way isn't asked for a second time)
  slow(page);
  assert.deepEqual(await w.timesAt(asks.slice(0, 2), 10), [7, 7]);
  assert.equal(n, 3);
});

test("the times to go for come in bit by bit, and it doesn't go on forever", async () => {
  let t = 0, asked = [], drawn = 0;
  const rows = () => ["a", "b", "c", "d"].map((map) => ({ map })), more = { now: () => t, pause: async (ms) => (t += ms), each: () => drawn++ };
  const some = rows();
  // a: at once · b: the second time · c: nobody's at that place · d: fails three times, then it's left alone
  assert.equal(await lookUp(some, async (l) => (asked.push(l.map((r) => r.map).join("")), l.map((r) => ({ a: 5, b: asked.length > 1 ? 6 : "late", c: null, d: "failed" })[r.map])), more), 1);
  assert.deepEqual([asked, some.map((r) => r.aim), drawn], [["abcd", "bd", "d"], [5, 6, null, undefined], 3]);
  // nothing ever comes
  t = 0;
  assert.equal(await lookUp(rows(), async (l) => ((t += 3000), l.map(() => "late")), more), 4);
  assert.ok(t >= 75000 && t < 80000);
  assert.equal(await lookUp([], () => assert.fail(), more), 0);
});

test("the maps I watch are in the backup", () => {
  const s = settings({ watch: ["surf_a"], lists: [{ id: "1", name: "x", game: "ksf", alert: false, records: true, maps: ["surf_b"] }] });
  const back = readBackup(backup(s));
  assert.deepEqual([back.settings.watch, back.settings.lists[0].records, back.left], [["surf_a"], true, []]);
  assert.deepEqual(readBackup(backup(settings({ watch: ["<b>"] }))).left, ["watch"]);
});

test("the second screen has the times of the groups on the map I'm on, looked up once", async () => {
  const s = settings({ me: BOB, screenGame: "ksf" }), asked = [], world = { map: "surf_a", now: T };
  const ksf = new KsfNow({ settings: s, now: () => world.now, connect: async () => server(1, world.map, [player("STEAM_0:1:2", "bob")]), times: async () => ({ maps: [], zones: {}, stats: null }) });
  const m = new Mine({ settings: s, library: { runs: [], find: () => null, before: () => null }, practice: { items: [] }, study: null, ksf, now: () => world.now, groups: async (game, map) => (asked.push([game, map]), map === "surf_a" ? { ksf: { wr: 50 } } : { error: "no" }) });
  const see = async () => {
    for (let i = 0; i < 4; i++) await m.screen(), await new Promise((r) => setTimeout(r, 2));
    return (await m.screen()).reach;
  };
  assert.equal((await see()).ksf.wr, 50);
  world.map = "surf_b";
  world.now += 2 * MIN;
  assert.equal(await see(), null, "the other map's times aren't this one's");
  assert.deepEqual(asked, [["ksf", "surf_a"], ["ksf", "surf_b"]]);
});
