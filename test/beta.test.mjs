import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KEY, Unfinished, seedBeta, usable } from "../src/beta.js";
import { STORE_URL, call, install } from "../src/net.js";
import { Store } from "../src/store.js";

const dir = mkdtempSync(join(tmpdir(), "surf-beta-test-")), list = JSON.parse(readFileSync(new URL("../src/beta-maps.json", import.meta.url), "utf8"));
const stores = [], open = (name) => (stores.push(new Store(join(dir, `${name}.db`))), stores.at(-1));
after(() => {
  for (const s of stores) s.close();
  rmSync(dir, { recursive: true, force: true });
});
const kept = (store) => JSON.parse(store.run([["GET", KEY]])[0].result);

test("beta maps: a new computer starts from the list that comes along, and never over its own", () => {
  const store = open("seed");
  assert.equal(seedBeta(store, { now: () => 1000 }), true);
  assert.deepEqual(kept(store), { ...list, until: 1000 + 5 * 60000 });
  store.run([["SET", KEY, '{"mine":1}']]);
  assert.equal(seedBeta(store), false);
  assert.deepEqual(kept(store), { mine: 1 });
});

test("beta maps: a list that's missing or damaged is left out, and the app starts anyway", () => {
  const store = open("bad"), said = console.error;
  console.error = () => {};
  for (const read of [() => { throw new Error("no file"); }, () => "{", () => "null", () => JSON.stringify({ ...list, maps: [] }), () => JSON.stringify({ ...list, maps: [{ id: 1 }] })]) assert.equal(seedBeta(store, { read }), false);
  console.error = said;
  assert.equal(store.run([["GET", KEY]])[0].result, null);
});

// (the key and the shape are the site's: this fails when a sync changes either, or comes with a newer list of its own.
// Then `npm run beta-maps` makes a new one)
test("beta maps: the site's code takes the list as its own, and asks Momentum for none of them", async () => {
  assert.ok(usable(list));
  const store = open("site"), asked = [];
  seedBeta(store);
  install({ store, fetch: async (url) => (asked.push(String(url)), /\/maps\?/.test(url) ? Response.json({ totalCount: 1, data: [{ id: 999999, name: "surf_ranked" }] }) : Response.json({ message: "no" }, { status: 404 })) });
  Object.assign(process.env, { KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "local", CPU_DAY_MIN: "100000", CPU_MONTH_MIN: "1000000", CPU_BROWSER_MIN: "100000", CPU_BROWSER_MONTH_MIN: "1000000" });
  const { default: surf } = await import("../site/api/surf.js");
  const { maps } = JSON.parse((await call(surf, { url: "/api/surf?boards=1" })).body.toString());
  assert.equal(maps.filter((m) => m.beta).length, list.maps.length);
  assert.deepEqual(asked.filter((url) => /\/maps\/\d+/.test(url)), []);
});

test("recommendations: a beta map I've finished isn't one to finish, also when my runs on them aren't all found yet", async () => {
  const runs = { 1: [], 2: [{ rank: 20 }], 3: null, 4: [] }, asked = [];
  let now = 1e6;
  const u = new Unfinished({ now: () => now, mine: async (id) => (asked.push(id), runs[id] || Promise.reject(new Error("429"))) });
  const d = { pending: 1, mmNew: { level: [{ mapID: 2 }], beta: [1, 2, 3, 4].map((mapID) => ({ mapID })) } }, left = async (o) => (await u.only(d, o)).mmNew.beta.map((m) => m.mapID);
  assert.deepEqual(await left(), [1, 4]); // (3 couldn't be looked up: not said to be unfinished)
  assert.deepEqual([d.mmNew.beta.length, (await u.only(d)).mmNew.level], [4, [{ mapID: 2 }]]);
  // (only the one that failed is asked about again soon after)
  assert.deepEqual(asked, [1, 2, 3, 4, 3]);
  runs[4] = [{ rank: 1 }];
  assert.deepEqual(await left(), [1, 4]);
  assert.deepEqual(await left({ again: true }), [1]);
  runs[1] = [{ rank: 5 }];
  now += 3 * 60000;
  assert.deepEqual(await left(), []);
  assert.equal(asked.filter((id) => id === 2).length, 1);
  for (const x of [null, { error: "no" }, { mmNew: { beta: [] } }]) assert.equal(await u.only(x), x);
});
