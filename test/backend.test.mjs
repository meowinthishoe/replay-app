import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { Backend } from "../src/backend.js";

// pretend background processes: each question is answered at once, and `idle` says whether they can be let go
const started = [];
let idle = true;
const fork = (_file, [options]) => {
  const child = Object.assign(new EventEmitter(), {
    role: JSON.parse(options).role, killed: false,
    postMessage: ({ id, ...req }) => queueMicrotask(() => child.emit("message", { id, result: req.idle ? idle : { status: 200 } })),
    kill: () => (child.killed = true),
  });
  started.push(child);
  return child;
};
const settled = () => new Promise((r) => setImmediate(r));
const ask = (b, path) => b.request({ method: "GET", url: `https://www.ibemeowing.xyz${path}`, headers: {} });

test("backend: the processes are let go once nothing is asked, and started again by the next question", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const b = new Backend({ dir: "x", me: { id: 1 }, fork });
  await ask(b, "/api/surf?boards=1");
  await ask(b, "/api/surf?map=surf_mesa");
  const [stats, maps] = started;
  assert.deepEqual([stats.role, maps.role], ["stats", "maps"]);
  mock.timers.tick(31000);
  await settled();
  assert.deepEqual([stats.killed, maps.killed], [false, true]);
  // (still working something out by itself: asked again later)
  idle = false;
  mock.timers.tick(120000);
  await settled();
  assert.equal(stats.killed, false);
  idle = true;
  mock.timers.tick(120000);
  await settled();
  assert.equal(stats.killed, true);
  assert.equal(started.length, 2);
  assert.equal((await ask(b, "/api/surf?boards=1")).status, 200);
  assert.equal(started.length, 3);
  b.stop();
  mock.timers.reset();
});
