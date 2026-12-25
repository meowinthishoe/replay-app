import { test } from "node:test";
import assert from "node:assert/strict";
import { mapPieces } from "../src/net.js";

const URL_ = "https://cdn.momentum-mod.org/maps/2c277815-7a90-44d2-9538-7ce8d5ecd175.bsp", file = Buffer.from(Array.from({ length: 5000 }, (_, i) => i % 251));
const quick = { stalled: 40, wait: () => Promise.resolve() };
// a server that sends what's asked for, in chunks. how(n) → { every: ms between chunks, stop: after this many bytes, hang }
const server = (how) => {
  const asked = [];
  return { asked, fetch: async (_url, { headers, signal }) => {
    const [, a, b] = /^bytes=(\d+)-(\d+)$/.exec(headers.Range).map(Number), piece = file.subarray(a, Math.min(b, file.length - 1) + 1), { every = 0, stop = Infinity, hang = false } = how(asked.length) || {};
    asked.push(a);
    let at = 0;
    const body = new ReadableStream({ async pull(c) {
      await new Promise((r) => setTimeout(r, every));
      if (at >= stop) return hang ? new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason))) : c.error(new Error("net::ERR_CONNECTION_RESET"));
      if (at >= piece.length) return c.close();
      c.enqueue(new Uint8Array(piece.subarray(at, (at += 500))));
    } }, { highWaterMark: 0 });
    return new Response(body, { status: 206, headers: { "content-length": String(piece.length) } });
  } };
};
const piece = async (s, from = 100, to = 4099) => Buffer.from(await (await mapPieces(s.fetch, quick)(URL_, { headers: { Range: `bytes=${from}-${to}` }, signal: AbortSignal.timeout(1) })).arrayBuffer());

test("a map's piece on a slow connection: as long as something comes in, it's waited for", async () => {
  const s = server(() => ({ every: 15 })); // (120 ms in all, three times as long as it may stand still)
  assert.ok((await piece(s)).equals(file.subarray(100, 4100)));
  assert.deepEqual(s.asked, [100]);
});

test("a map's piece that breaks off or stands still goes on where it was", async () => {
  const s = server((n) => [{ stop: 1000 }, { stop: 500, hang: true }][n]);
  assert.ok((await piece(s)).equals(file.subarray(100, 4100)));
  assert.deepEqual(s.asked, [100, 1100, 1600]);
});

test("a map's piece without a connection fails after a few tries, and one that isn't there at once", async () => {
  const s = server(() => ({ stop: 0 }));
  await assert.rejects(piece(s), /ERR_CONNECTION_RESET/);
  assert.equal(s.asked.length, 4);
  let n = 0;
  const res = await mapPieces(async () => (n++, new Response("no", { status: 404 })), quick)(URL_, { headers: { Range: "bytes=0-9" } });
  assert.deepEqual([res.status, n], [404, 1]);
});

test("a map's piece at the end of the file, and a server that sends all of it", async () => {
  assert.ok((await piece(server(() => null), 4500, 9000)).equals(file.subarray(4500)));
  const res = await mapPieces(async () => new Response(file), quick)(URL_, { headers: { Range: "bytes=5-9" } });
  assert.equal(res.status, 200);
  assert.ok(Buffer.from(await res.arrayBuffer()).equals(file));
});
