import { test } from "node:test";
import assert from "node:assert/strict";
import { Alerts, goalDone, goalText } from "../src/alerts.js";
import { joinable, serversIn } from "../src/servers.js";
import { clipBits } from "../src/viewer-clip.js";

const T = 1e12, me = { id: 1, steam: "76561197960265733" };
const rig = (data = {}) => {
  const d = { me, told: {}, alerts: {}, ...data }, said = [], world = { rows: {}, tops: [], ksf: null, goals: {}, mine: null, servers: [], asked: [] };
  let now = T;
  const a = new Alerts({
    settings: { get: (k) => d[k], set: (x) => Object.assign(d, structuredClone(x)) }, now: () => now, tell: (x) => said.push(x),
    following: { get people() { return world.people || []; }, rows: (p, g) => world.rows[g] || [] },
    tops: async (ids) => (world.askedTops = ids, world.tops), servers: async () => world.servers,
    ask: async (path) => {
      world.asked.push(path);
      if (path.includes("ksf=")) return world.ksf ? { maps: { list: world.ksf } } : { error: "down" };
      return path.includes("goals=") ? { goals: world.goals } : world.mine;
    },
  });
  return { a, d, said, world, later: (ms) => (now += ms) };
};

test("alerts: a followed player's new pb, once, and not one already seen on the page", () => {
  const { a, said, world, d } = rig();
  world.people = [{ steam: "7", id: 7, name: "bob", seen: { momentum: T, ksf: T } }];
  world.rows.momentum = [{ game: "momentum", map: "surf_old", time: "50.000", date: T - 5 }];
  a.people();
  assert.equal(said.length, 0);
  world.rows.momentum.unshift({ game: "momentum", map: "surf_a", time: "40.000", date: T + 5, rank: 12, vs: { time: "41", diff: 1.5 } });
  a.people();
  a.people();
  assert.deepEqual(said, [{ kind: "beat", title: "bob beat your time on surf_a", body: "40.000 · #12 · momentum mod\n1.5 s faster than you", open: "/surf?following" }]);
  // many at once are one
  world.rows.ksf = [1, 2, 3, 4].map((n) => ({ game: "ksf", map: `surf_${n}`, time: "1", date: T + 10 + n }));
  a.people();
  assert.equal(said.length, 2);
  assert.match(said[1].title, /^4 new pbs/);
  // off: nothing is said, and it isn't caught up on later
  d.alerts = { people: false };
  world.rows.ksf.unshift({ game: "ksf", map: "surf_z", time: "1", date: T + 99 });
  a.people();
  d.alerts = {};
  a.people();
  assert.equal(said.length, 2);
});

test("alerts: a lost record and top 10 place, on both games", async () => {
  const { a, said, world } = rig();
  world.tops = [{ id: 1, map: "surf_a", rank: 1 }, { id: 2, map: "surf_b", rank: 9 }, { id: 3, map: "surf_c", rank: 4 }];
  world.ksf = [{ map: "surf_k", label: "wr" }, { map: "surf_l", label: "rank 10" }, { map: "surf_m", label: "g3" }];
  await a.places();
  assert.equal(said.length, 0, "the first look only learns them");
  world.tops = [{ id: 1, map: "surf_a", failed: true }, { id: 2, map: "surf_b", rank: 11 }, { id: 3, map: "surf_c", rank: 5 }];
  world.ksf = null;
  await a.places();
  assert.deepEqual(world.askedTops, [1, 2, 3]);
  assert.deepEqual(said.map((s) => s.title), ["you're out of the top 10 on surf_b"]);
  // (what couldn't be asked is remembered)
  world.tops = [{ id: 1, map: "surf_a", rank: 2 }];
  world.ksf = [{ map: "surf_k", label: "rank 3" }, { map: "surf_l", label: "g1" }];
  await a.places();
  assert.deepEqual(said.slice(1).map((s) => s.title), ["your record on surf_a was beaten", "your record on surf_k was beaten", "you're out of the top 10 on surf_l"]);
  // a leaderboard that was cleared isn't somebody beating me
  world.tops = [{ id: 1, map: "surf_a", rank: null }];
  await a.places();
  assert.equal(said.length, 4);
});

test("alerts: a goal that gets done, but not one that was done when it was made", async () => {
  const list = [{ id: "a", kind: "place", map: "surf_a", place: "g2" }, { id: "b", kind: "time", map: "surf_b", secs: 61.5 }, { id: "c", kind: "maps", value: 10 }];
  const { a, said, world } = rig({ goals: { who: 1, sys: "ksf", list } });
  world.goals = { "surf_a:g2": { done: false }, surf_b: { pb: { secs: 60 } } };
  world.mine = { momentum: { stats: { mapsCompleted: 9 }, points: { total: 5 } } };
  await a.goals();
  assert.equal(said.length, 0);
  world.goals["surf_a:g2"].done = true;
  world.mine.momentum.stats.mapsCompleted = 10;
  await a.goals();
  await a.goals();
  assert.deepEqual(said.map((s) => s.body), ["g2 on surf_a", "finish 10 maps"]);
  assert.equal(goalText(list[1]), "under 1:01.500 on surf_b");
  assert.equal(goalDone({ kind: "points", value: 5 }, null, { momentum: { pending: 3, points: { total: 9 } } }), null);
  assert.equal(goalDone({ kind: "points", value: 8 }, null, { momentum: { points: { total: 1, by: { mm: { total: 9 } } } } }, "mm"), true);
});

test("alerts: a goal that's made while the others are being looked at is looked at right after", async () => {
  const { a, d, world } = rig(), ask = a.ask, goal = (id) => ({ id, kind: "time", map: `surf_${id}`, secs: 9 });
  let go;
  const held = new Promise((ok) => (go = ok));
  a.ask = async (path) => (await held, ask(path));
  world.goals = { surf_a: { pb: null }, surf_b: { pb: null } };
  a.setGoals({ list: [goal("a")], sys: "mm" });
  a.setGoals({ list: [goal("a"), goal("b")], sys: "mm" });
  go();
  await new Promise((ok) => setTimeout(ok, 20));
  assert.deepEqual(world.asked, ["/api/surf?goals=surf_a", "/api/surf?goals=surf_a%2Csurf_b"]);
  assert.deepEqual(d.told.goals, { a: false, b: false });
});

const row = (x) => `{"serverID":1,"name":"${x.name || "EU"}","ip":"1.2.3.4","port":${x.port || 27015},"map":"${x.map}","isLinear":true,"tier":${x.tier || 1},"cp_count":4,"time_left":${x.left ?? 900},"updated":${T / 1000},"playerCount":3,"private":${!!x.shut},"archived":false,"players":[]}`;
test("alerts: ksf's servers", async () => {
  const servers = serversIn([{ map: "surf_new" }, { map: "surf_done", port: 2 }, { map: "surf_want", port: 3, tier: 6 }, { map: "surf_hard", port: 4, tier: 5 }, { map: "surf_ending", port: 5, left: 30 }, { map: "surf_vip", port: 6, name: "Expert" }, { map: "surf_shut", port: 7, shut: true }].map(row).join(), T);
  assert.equal(servers.length, 6);
  assert.equal(servers.filter(joinable).length, 4);
  assert.deepEqual(serversIn(row({ map: 'x\\" onclick' }), T), []);
  const { a, said, world, later } = rig({ serverTiers: [1], serverMaps: ["surf_want"] });
  world.servers = servers;
  // (not known what's finished: only the ones asked for by name)
  await a.onServers();
  assert.deepEqual(said.map((s) => s.title), ["surf_want is on ksf EU"]);
  world.ksf = [{ map: "surf_done", label: "g3" }];
  await a.onServers();
  await a.onServers();
  assert.deepEqual(said.slice(1).map((s) => [s.title, s.join, s.body]), [["surf_new is on ksf EU", "1.2.3.4:27015", "you haven't finished it · t1, linear\n3 players · about 15 min left"]]);
  later(4 * 3600000);
  await a.onServers();
  assert.equal(said.length, 4);
  // a lot at once are one, and a map on two servers counts once
  const many = rig({ serverTiers: [1] });
  many.world.ksf = [];
  many.world.servers = serversIn([1, 2, 3, 4, 5, 5].map((n, i) => row({ map: `surf_${n}`, port: 100 + i })).join(), T);
  await many.a.onServers();
  await many.a.onServers();
  assert.deepEqual(many.said.map((s) => [s.title, s.join]), [["5 maps you haven't finished are on ksf's servers", undefined]]);
  // one that's asked for by name too: the server with more on it
  const two = rig({ serverMaps: ["surf_want"] });
  two.world.servers = [["a", 3], ["b", 9]].map(([address, players]) => ({ ...servers[2], address, players }));
  await two.a.onServers();
  await two.a.onServers();
  assert.deepEqual(two.said.map((s) => s.join), ["b"]);
  // nothing picked: ksf isn't even asked
  const off = rig();
  off.a.servers = () => assert.fail("asked");
  await off.a.onServers();
});

test("clips: as good as fits in 10 MB", () => {
  assert.equal(clipBits(3), 16e6);
  assert.ok((clipBits(20) * 20) / 8 < 10e6 && clipBits(20) > 3e6);
  assert.equal(clipBits(120), null);
});

test("alerts: a new map on momentum, once, and none for the maps there were at first", async () => {
  const { a, d, said } = rig();
  let answer = { ids: [1, 2], news: [] };
  a.newMaps = async (known) => (a.known = known, answer);
  await a.maps();
  assert.equal(a.known, null);
  assert.deepEqual([d.told.maps, said], [{ ids: [1, 2], news: [] }, []]);
  answer = { ids: [1, 2, 3], news: [{ id: 3, map: "surf_c", tier: 4, ranked: true, stages: 6 }] };
  await a.maps();
  assert.deepEqual(a.known, [1, 2]);
  assert.deepEqual(said, [{ kind: "maps", title: "new map: surf_c", body: "tier 4 · 6 stages · momentum mod", open: "/surf/map/surf_c" }]);
  assert.deepEqual(d.told.maps.news.map((m) => [m.map, m.at]), [["surf_c", T]]);
  // off: it isn't told, but the page about what's new still has it
  d.alerts = { maps: false };
  answer = { ids: [1, 2, 3, 4], news: [{ id: 4, map: "surf_d", tier: null, ranked: false, stages: 0 }] };
  await a.maps();
  assert.equal(said.length, 1);
  assert.deepEqual(d.told.maps.news.map((m) => m.map), ["surf_d", "surf_c"]);
});
