import { test } from "node:test";
import assert from "node:assert/strict";
import { STORE_URL, call, install } from "../src/net.js";
import { Store } from "../src/store.js";

// The site's own code with a pretend Momentum: a map's rank is looked up again, and it isn't told
test("a rank Momentum doesn't give keeps its last one, and is looked at again", async () => {
  const store = new Store(":memory:"), key = "surf:momentum:7";
  const run = { mapID: 5, gamemode: 1, trackType: 0, trackNum: 1, style: 0, time: 45.15, createdAt: new Date(Date.now() - 9e6).toISOString() };
  let board = null;
  const fetch = async (input) => {
    const u = new URL(String(input));
    if (u.hostname !== "api.momentum-mod.org") return new Response("", { status: 500 });
    if (u.pathname.endsWith("/leaderboard")) return board ? board() : Response.json({ totalCount: 57, data: [u.searchParams.has("userIDs") ? { rank: 20, time: 45.15 } : { rank: 1, time: 42.7, userID: 1 }] });
    if (u.pathname.endsWith("/runs")) return Response.json({ totalCount: 1, data: [run] });
    if (u.pathname.endsWith("/maps/5")) return Response.json({ id: 5, name: "surf_x", status: 0, images: [], leaderboards: [{ gamemode: 1, trackType: 0, trackNum: 1, style: 0, tier: 1, type: 0 }] });
    if (u.pathname.endsWith("/users/7")) return Response.json({ id: 7, alias: "me", steamID: "76561197960265733", userStats: {} });
    return Response.json({ totalCount: 0, data: [] });
  };
  const was = globalThis.fetch;
  install({ fetch, store, replays: {} });
  Object.assign(process.env, { KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "local", MOMENTUM_USER_ID: "7", CPU_DAY_MIN: "100000", CPU_MONTH_MIN: "1000000" });
  try {
    const { default: surf } = await import("../site/api/surf.js");
    const saved = () => JSON.parse(store.run([["HGET", key, "5"]])[0].result);
    const step = async () => {
      // (ranked long ago: due to be looked at again)
      const e = store.run([["HGET", key, "5"]])[0].result;
      store.run([...(e ? [["HSET", key, "5", JSON.stringify({ ...JSON.parse(e), checked: 1 })]] : []), ["DEL", `${key}:lock`]]);
      await call(surf, { url: "/api/surf?step=1" });
      const { rank, total, wr, checked } = saved();
      return { rank, total, wr, again: !checked };
    };
    const known = { rank: 20, total: 57, wr: 42.7 };
    assert.deepEqual(await step(), { ...known, again: false });
    board = () => new Response("{}", { status: 429, headers: { "retry-after-long": "40" } });
    const t = Date.now();
    assert.deepEqual(await step(), { ...known, again: true });
    assert.ok(Date.now() - t < 2000, "a long wait isn't asked into");
    board = () => { throw new Error("net::ERR_INTERNET_DISCONNECTED"); };
    assert.deepEqual(await step(), { ...known, again: true });
  } finally {
    globalThis.fetch = was;
  }
});
