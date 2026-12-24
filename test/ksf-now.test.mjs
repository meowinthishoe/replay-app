import { test } from "node:test";
import assert from "node:assert/strict";
import { KsfNow, gameNow, timesOf, whereIs } from "../src/ksf-now.js";
import { Mine } from "../src/mine.js";

const T = 1.8e12, me = { id: 1, steam: "76561197960265733" }, MIN = 60000; // STEAM_0:1:2
const server = (map, who = [], { linear = false, id = 1 } = {}) => `{"serverID":${id},"name":"EU","ip":"1.2.3.4","port":27015,"map":"${map}","isLinear":${linear},"tier":2,"cp_count":3,"b_count":1,"time_left":600,"updated":${T / 1000},"playerCount":${who.length},"private":false,"players":[${who.map((s) => `{"player_id":1,"steamid":"${s}","playername":"\\"serverID\\":9","zone":1}`).join()}]}`;
const tick = () => new Promise((r) => setTimeout(r, 5));
const rig = (d = {}) => {
  const world = { now: T, page: server("surf_a"), times: { maps: [], zones: {}, stats: { points: 1234, globalRank: { rank: 5 } } }, asked: { servers: 0, times: 0 } }, data = { me, ...d };
  const settings = { get: (k) => data[k], set: (x) => Object.assign(data, x) };
  const k = new KsfNow({ settings, now: () => world.now, connect: async () => (world.asked.servers++, world.page), times: async () => (world.asked.times++, world.times) });
  // (as the page does: what's known now, and what came in a moment later)
  const see = async () => (k.view(), await tick(), k.view(), await tick(), k.view());
  return { k, world, data, settings, see };
};
const map = (name, time, date, more) => ({ map: name, time, date, label: "g4", wrDiff: "5.000", finishes: 3, ...more });

test("ksf: the server I'm on, by either way of writing a steam id", () => {
  const page = [server("surf_a", ["STEAM_0:0:7"]), server("surf_b", ["STEAM_0:0:8", "STEAM_1:1:2"], { id: 2 })].join();
  const on = whereIs(page, me.steam, T);
  assert.deepEqual([on.map, on.name, on.stages, on.bonuses, on.players, on.until], ["surf_b", "EU", 3, 1, 2, T + 600000]);
  assert.equal(whereIs(page, "76561197960265999", T), null);
  assert.equal(whereIs(server("surf_c", ["STEAM_0:1:2"], { linear: true }), me.steam, T).stages, 0);
});

test("ksf: my times, the record being mine among them", () => {
  const t = timesOf([map("surf_A", "1:00.500", 5), map("surf_w", "50.000", 9, { label: "rank 1", wrDiff: null })], { surf_a: [[2, "9.000", "1.500", 40, 90, 7], [31, "8.000", null, 1, 90, 6]] });
  assert.deepEqual(t.map((x) => [x.map, x.track, x.time, x.wr, x.label]), [["surf_w", "main", 50, 0, "wr"], ["surf_a", "s2", 9, 1.5, "rank 40"], ["surf_a", "b1", 8, 0, "wr"], ["surf_a", "main", 60.5, 5, "g4"]]);
});

test("ksf: on a server, my times on its map, then a new pb against the old one", async () => {
  const { world, see } = rig();
  world.page = server("surf_a", ["STEAM_0:1:2"]);
  world.times.maps = [map("surf_a", "1:00.500", T - 90 * 86400000)];
  world.times.zones = { surf_a: [[1, "20.000", "1.000", 9, 90, 1], [3, "20.000", "2.500", 9, 90, 1], [31, "8.000", "9.000", 9, 90, 1]] };
  let v = await see();
  assert.deepEqual([v.on.map, v.on.pb.time, v.on.pb.vsWr, v.on.stages, v.on.bonuses, v.on.worst, v.on.left], ["surf_a", 60.5, 5, [2, 3], [1, 1], { track: "s3", vsWr: 2.5 }, 10]);
  assert.deepEqual([v.session, v.last.fresh, v.last.vsPb], [null, false, null]);
  // (asked for every few seconds, but ksf isn't)
  for (let i = 0; i < 5; i++) await see();
  assert.deepEqual(world.asked, { servers: 1, times: world.asked.times });
  assert.ok(world.asked.times <= 2);
  world.now += 2 * MIN;
  const at = world.now - MIN;
  world.times = { ...world.times, maps: [map("surf_a", "58.000", at)], zones: { surf_a: [[1, "20.000", "1.000", 9, 90, 1], [3, "19.000", "1.500", 9, 90, at + 1000]] } };
  v = await see();
  // (the run, not its last stage)
  assert.deepEqual([v.last.track, v.last.time, v.last.vsPb, v.last.fresh, v.session.pbs, v.session.parts], ["main", 58, -2.5, true, 1, 1]);
  // stage times that couldn't be read this time: the ones from before
  world.now += 2 * MIN;
  world.times = { ...world.times, zones: null };
  v = await see();
  assert.deepEqual([v.on.stages, v.last.vsPb], [[2, 3], -2.5]);
  // an older copy of the page: the new pb stays
  world.now += 2 * MIN;
  world.times = { ...world.times, maps: [map("surf_a", "1:00.500", T - 90 * 86400000)] };
  v = await see();
  assert.deepEqual([v.on.pb.time, v.last.time, v.last.vsPb], [58, 58, -2.5]);
});

test("ksf: not answering, somebody who never played there, and somebody else", async () => {
  // (the first answer can be an old one: asked once more right away)
  const first = rig();
  await first.see();
  first.world.now += 11000;
  await first.see();
  first.world.now += 11000;
  await first.see();
  assert.equal(first.world.asked.times, 2);
  const { k, world, data, see } = rig();
  world.times = { error: "ksf.surf answered 503" };
  assert.deepEqual([(await see()).ready, k.view().error], [false, "ksf.surf answered 503"]);
  world.times = { error: "That Steam account hasn't played on ksf." };
  world.now += 6 * MIN;
  await see();
  const n = world.asked.times;
  world.now += 30 * MIN;
  await see();
  assert.equal(world.asked.times, n);
  data.me = { id: 2, steam: "76561197960265999" };
  world.times = { maps: [map("surf_z", "10.000", 5)], zones: {}, stats: null };
  assert.equal((await see()).last.map, "surf_z");
  data.me = { id: 3 };
  assert.equal(k.view(), null);
});

test("the second screen: the game being played, or the one picked", async () => {
  const k = { on: null, at: T - 5 * MIN };
  assert.equal(gameNow("auto", { ...k, on: {} }, T, T), "ksf");
  assert.equal(gameNow("auto", k, T - 9 * MIN, T), "ksf");
  assert.equal(gameNow("auto", k, T - MIN, T), "momentum");
  assert.equal(gameNow("auto", { ...k, at: T - 13 * 60 * MIN }, 0, T), "momentum");
  assert.equal(gameNow("auto", null, 0, T), "momentum");
  assert.equal(gameNow("momentum", { ...k, on: {} }, 0, T), "momentum");
  assert.equal(gameNow("ksf", null, T, T), "ksf");
  // picked momentum: ksf isn't even asked
  const { settings, data, k: now, world } = rig({ screenGame: "momentum" });
  const mine = new Mine({ settings, library: { runs: [], find: () => null, before: () => null }, practice: { items: [] }, study: null, ksf: now, now: () => T });
  assert.deepEqual([(await mine.screen()).game, world.asked.servers], ["momentum", 0]);
  data.screenGame = "ksf";
  assert.deepEqual([(await mine.screen()).game, world.asked.servers], ["ksf", 1]);
});
