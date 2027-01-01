import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Following, MAX, secs, steam64 } from "../src/following.js";

const DAY = 86400000, T = 1e12;
const steam = (n) => `STEAM_0:1:${n}`;
// two people: 5 plays both, 9 only ksf
const rig = ({ people = null, me = { id: 1, steam: steam64(steam(1)) }, momentum = {}, ksf = {}, find = async () => ({ error: "nobody" }) } = {}) => {
  const data = { following: people, me }, asked = [];
  let now = T, changes = 0;
  const f = new Following({
    settings: { get: (k) => data[k], set: (x) => Object.assign(data, x) }, find, now: () => now, changed: () => changes++,
    steamOf: async (id) => (id < 100 ? steam64(steam(id)) : null), momentumOf: async (s) => (s === steam64(steam(5)) ? 5 : null),
    ask: async (path) => {
      asked.push(path);
      const q = new URL(path, "http://x").searchParams;
      if (q.has("recent")) return { players: q.get("recent").split(",").map((id) => ({ id: Number(id), pbs: momentum[id] ?? null })) };
      const list = ksf[q.get("ksf")];
      return list ? { player: { name: "k", steam: steam(9), avatar: null }, recent: [], maps: { list } } : { error: "That Steam account hasn't played on ksf." };
    },
  });
  return { f, data, asked, later: (ms) => (now += ms), changes: () => changes };
};
const run = (map, date, more) => ({ map, time: "50.000", date, tier: 1, rank: 7, total: 90, ...more });

test("following: ids and times", () => {
  assert.equal(steam64("STEAM_0:1:2"), "76561197960265733");
  assert.equal(steam64("76561197960265733"), "76561197960265733");
  for (const x of [null, "", "bob", 5, "STEAM_0:2:5"]) assert.equal(steam64(x), null);
  assert.equal(secs("1:02.500"), 62.5);
  assert.equal(secs("40.5"), 40.5);
  for (const x of [null, "", "x"]) assert.equal(secs(x), null);
});

test("following: one of their accounts is enough for both games", async () => {
  const { f, data, asked } = rig({ momentum: { 5: [run("surf_a", T - DAY)] }, ksf: { [steam64(steam(5))]: [{ map: "surf_b", time: "40.000", label: "rank 3", date: T - DAY }], [steam64(steam(1))]: [{ map: "surf_b", time: "41.500", date: 5 }] } });
  assert.ok((await f.follow({ steam: steam(5), name: "five" })).followed);
  await f.check();
  assert.equal(data.following[0].id, 5);
  const [p] = f.view().people;
  assert.deepEqual(p.games.map((g) => [g.game, g.pbs.map((r) => r.map), g.news]), [["momentum", ["surf_a"], 0], ["ksf", ["surf_b"], 0]]);
  assert.deepEqual(p.games[1].pbs[0].vs, { time: "41.500", diff: 1.5 });
  assert.equal(p.games[1].pbs[0].rank, 3);
  assert.ok(asked.some((a) => a.startsWith("/api/surf?recent=5&")));
  // the same person by the other account, and me
  assert.equal((await f.follow({ id: 5, alias: "five" })).already, true);
  assert.match((await f.follow({ id: 1, alias: "me" })).error, /that's you/);
  assert.equal(data.following.length, 1);
});

test("following: new until it was on screen, and marked on the page until it's marked as seen", async () => {
  const momentum = { 5: [run("surf_old", T - DAY)] }, { f, data, later } = rig({ momentum });
  await f.follow({ id: 5, alias: "five" });
  await f.check();
  assert.deepEqual([f.unseen, f.view().fresh], [0, 0]);
  momentum[5] = [run("surf_new", T + 1000), ...momentum[5]];
  later(DAY);
  await f.check();
  assert.deepEqual([f.unseen, f.view().fresh], [1, 1]);
  f.look();
  assert.deepEqual([f.unseen, f.view().fresh], [0, 1]);
  assert.equal(data.following[0].seen.momentum, T + 1000);
  f.look({ all: true });
  assert.equal(f.view().fresh, 0);
  // the next start: what came while the app was closed is new, the rest isn't
  const next = rig({ people: data.following, momentum: { 5: [run("surf_newer", T + 2000), ...momentum[5]] } });
  await next.f.check();
  assert.deepEqual(next.f.view().people[0].games[0].pbs.map((r) => r.isNew), [true, false, false]);
});

test("following: a game that doesn't answer keeps what was there, one they don't play isn't asked every time", async () => {
  const momentum = { 5: [run("surf_a", T)] }, { f, asked, later } = rig({ momentum });
  await f.follow({ id: 5, alias: "five" });
  await f.check();
  delete momentum[5];
  later(DAY / 48);
  await f.check();
  const [p] = f.view().people;
  assert.deepEqual(p.games.map((g) => [g.game, g.pbs.length, g.failed]), [["momentum", 1, false]]);
  assert.equal(asked.filter((a) => a.includes(`ksf=${steam64(steam(5))}`)).length, 1);
});

test("following: typed: somebody on ksf only, several with that name, nobody", async () => {
  const nine = steam64(steam(9)), typed = [];
  const { f, data } = rig({ ksf: { [steam(9)]: [], [nine]: [] }, find: async (t) => (typed.push(t), t === "many" ? { matches: [{ id: 2 }, { id: 3 }] } : { error: "that steam account hasn't played momentum mod" }) });
  assert.ok((await f.follow(`https://ksf.surf/players/${steam(9)}`)).followed);
  assert.equal(typed[0], steam(9));
  assert.deepEqual([data.following[0].id, data.following[0].steam], [null, nine]);
  assert.equal((await f.follow("many")).matches.length, 2);
  assert.match((await f.follow("nobody")).error, /momentum mod or ksf$/);
  assert.ok((await f.follow("  ")).error);
  f.unfollow({ steam: steam(9) });
  assert.deepEqual(data.following, []);
});

test("following: who was followed before the app kept the list comes along once, and there's an end to it", async () => {
  const { f, data } = rig();
  assert.equal(f.list(), null);
  await f.import([{ id: 5, alias: "five", avatar: "https://x/y.jpg", seen: 77 }, { id: "x" }, null]);
  assert.deepEqual([data.following.length, data.following[0].seen.momentum], [1, 77]);
  await f.import([{ id: 6, alias: "six" }]);
  assert.equal(data.following.length, 1);
  for (let i = 10; i < 10 + MAX; i++) f.add({ id: i, alias: `p${i}` });
  assert.equal(data.following.length, MAX);
  assert.match(f.add({ id: 99, alias: "one more" }).error, /already/);
});

test("the site's pages: goals and random maps are for whoever uses the app", () => {
  const code = readFileSync(new URL("../site/public/surf.js", import.meta.url), "utf8");
  assert.doesNotMatch(code, /localStorage\.getItem\("ownerPass"\)/);
  assert.match(code, new RegExp(`FOLLOW_MAX = ${MAX};`));
});

test("following: somebody followed by each of their accounts is one player once that's known", async () => {
  const two = [{ id: null, steam: steam64(steam(5)), name: "on ksf", seen: { momentum: T, ksf: T } }, { id: 5, steam: null, name: "on momentum", seen: { momentum: T, ksf: T } }];
  for (const people of [two, [...two].reverse()]) {
    const { f, data } = rig({ people, momentum: { 5: [run("surf_a", T - DAY)] } });
    await f.check();
    assert.deepEqual(data.following.map((p) => [p.id, p.steam]), [[5, steam64(steam(5))]]);
    assert.deepEqual(f.view().people.map((p) => p.games.find((g) => g.game === "momentum").pbs.map((r) => r.map)), [["surf_a"]]);
  }
});
