// Places at risk while my ranks aren't all in, asked of the real background process (src/worker.js) without Electron.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../src/store.js";

const dir = mkdtempSync(join(tmpdir(), "surf-risk-")), file = join(dir, "surf-7.db");
after(() => {
  // (Windows deletes nothing that's open, and src/worker.js has its store open for as long as it's there: it stays in the temp folder then)
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch (err) {
    if (process.platform !== "win32") throw err;
  }
});
const entry = (i, rank) => [String(i), JSON.stringify({ mapID: i, name: `surf_${i}`, tier: 1, rank, total: 100, time: 40, checked: 1 })];

test("places at risk: the app was closed while my ranks were worked out: it says so, goes on with them, and doesn't keep it", async () => {
  const before = new Store(file);
  before.run([["HSET", "surf:momentum:7", ...entry(1, 3), ...entry(2, 40)]]);
  before.close();
  const board = { data: [{ rank: 3, time: 40, userID: 7, user: { id: 7, alias: "me" } }, { rank: 4, time: 41, userID: 8, user: { id: 8, alias: "them" } }], totalCount: 100 };
  globalThis.testNet = { fetch: async (input) => (String(input?.url || input).includes("/leaderboard?") ? Response.json(board) : new Response("{}", { status: 404 })) };
  registerHooks({ resolve: (name, context, next) => (name === "electron" ? { url: "data:text/javascript,export const net = globalThis.testNet", shortCircuit: true } : next(name, context)) });
  const port = new EventEmitter(), waiting = new Map();
  port.postMessage = ({ id, ...said }) => waiting.get(id)?.(said);
  process.parentPort = port;
  process.argv.push(JSON.stringify({ role: "stats", dir, me: { id: 7, owner: false } }));
  await import("../src/worker.js");
  let n = 0;
  const ask = (what) => new Promise((r) => (waiting.set(++n, r), port.emit("message", { data: { id: n, ...what } })));
  const risk = async () => (await ask({ job: "atRisk", body: { game: "momentum" } })).result;
  const store = new Store(file), kept = () => store.run([["GET", "app:risk:7:momentum"]])[0].result;
  const d = await risk();
  assert.deepEqual([d.rows.map((r) => r.behind.name), d.groups.map((r) => r.map), d.pending, kept()], [["them"], ["surf_2"], true, null]);
  assert.equal((await ask({ idle: true })).result, false); // (still at my ranks: it isn't let go)
  store.close();
});
