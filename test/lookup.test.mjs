// Looking up a player with a lot of beta maps, with a pretend Momentum: the stats come without waiting for those.
import assert from "node:assert/strict";
import { test } from "node:test";
import { STORE_URL, call, install } from "../src/net.js";
import { Store } from "../src/store.js";

const PLAYER = 5, PBS = 250, RANKED = 30, BETAS = 60; // maps 1…250: pbs · 251…280: ranked, only a stage done · 1001…1060: beta
const day = (n) => new Date(Date.UTC(2026, 0, 1) + n * 3600000).toISOString();
const run = (id) => ({ mapID: id, gamemode: 1, trackType: 0, trackNum: 1, style: 0, time: 50 + id / 1000, createdAt: day(id) });
const list = (all, q) => ({ totalCount: all.length, returnCount: 0, data: all.slice(+q.get("skip") || 0, (+q.get("skip") || 0) + (+q.get("take") || 100)) });
const range = (from, n) => Array.from({ length: n }, (_, i) => from + i);
const map = (id) => ({ id, name: `surf_${id}`, status: id > 1000 ? 2 : 0, leaderboards: [{ gamemode: 1, trackType: 0, trackNum: 1, style: 0, type: 0, tier: 2 }] });

test("a player's stats don't wait for their beta maps, which come in newest first", async () => {
  const pbs = range(1, PBS).map(run).reverse(), feed = [...range(251, RANKED), ...range(1001, BETAS)].map((id) => ({ type: 4, data: id, createdAt: day(id) })).reverse();
  const asked = [], held = [];
  let hold = true;
  const store = new Store(":memory:");
  const real = globalThis.fetch;
  install({ store, replays: {}, fetch: async (url, init = {}) => {
    const u = new URL(url), q = u.searchParams, p = u.pathname.replace("/v1", "");
    if (u.hostname !== "api.momentum-mod.org") return new Response("", { status: 404 });
    if (p.startsWith("/users/") && p.endsWith("/activities")) return Response.json(list(q.get("type") === "4" ? feed : [], q));
    if (p.startsWith("/users/")) return Response.json({ id: +p.split("/")[2], alias: "someone", steamID: "76561198000000005", userStats: {} });
    if (p === "/runs") return Response.json(list(pbs, q));
    if (p === "/maps") return Response.json(list(range(1, PBS + RANKED).map(map), q));
    const board = /^\/maps\/(\d+)\/leaderboard$/.exec(p);
    if (!board) return Response.json(map(+p.split("/")[2]));
    const id = +board[1];
    asked.push(id);
    if (init.priority === "low" && hold) await new Promise((r) => held.push(r));
    // (a private one)
    if (id === 1001) return new Response("", { status: 404 });
    return Response.json({ totalCount: 100, data: [{ ...run(id), rank: 7 }] });
  } });
  Object.assign(process.env, { KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "local", CPU_DAY_MIN: "100000", CPU_MONTH_MIN: "1000000", MOMENTUM_USER_ID: "6", BETA_WAIT_MS: "1500" });
  try {
    const { default: surf } = await import("../site/api/surf.js");
    const get = async (more) => JSON.parse((await call(surf, { url: `/api/surf?compare=${PLAYER}${more}` })).body);
    const from = Date.now(), d = await get("&solo=1");
    assert.equal(d.momentum.error, undefined);
    assert.ok(Date.now() - from < 10000, `${Date.now() - from} ms`);
    assert.ok(d.momentum.pending > 0);
    assert.ok(d.late);
    assert.ok(!asked.some((id) => id > 250 && id <= 280), "a ranked map without a pb isn't asked about");
    // the newest beta maps are there before the rest
    assert.equal(d.momentum.recent[0].mapID, 1000 + BETAS);
    const some = d.momentum.bestOf;
    assert.ok(some > PBS && some < PBS + BETAS, `${some} maps`);
    hold = false;
    const key = `surf:momentum:${PLAYER}:beta`, kept = () => store.run([["GET", key]])[0].result;
    for (const end = Date.now() + 20000; !kept() && Date.now() < end; ) held.splice(0).forEach((r) => r()), await new Promise((r) => setTimeout(r, 20));
    assert.equal(JSON.parse(kept()).runs.length, BETAS - 1);
    // (kept for half an hour, though one of them is private)
    assert.ok(store.q.key.get(key).expires - Date.now() > 20 * 60000);
    // (a batch can be asked for once every few seconds: src/store.js)
    store.run([["DEL", `surf:momentum:${PLAYER}:lock`], ["DEL", "surf:momentum:guest-lock"]]);
    const all = await get("&step=1");
    assert.equal(all.momentum.bestOf, PBS + BETAS - 1);
  } finally {
    globalThis.fetch = real;
  }
});
