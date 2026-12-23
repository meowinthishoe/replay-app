import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../src/store.js";

const run = (s, ...cmd) => {
  const [r] = s.run([cmd]);
  if (r.error) throw new Error(r.error);
  return r.result;
};

test("strings: set, get, expiry, NX", () => {
  let now = 1000;
  const s = new Store(":memory:", { now: () => now });
  assert.equal(run(s, "SET", "a", "1"), "OK");
  assert.equal(run(s, "GET", "a"), "1");
  assert.equal(run(s, "SET", "a", "2", "NX"), null);
  assert.equal(run(s, "SET", "b", "x", "EX", "10"), "OK");
  now += 9999;
  assert.equal(run(s, "GET", "b"), "x");
  now += 1;
  assert.equal(run(s, "GET", "b"), null);
  assert.equal(run(s, "SET", "b", "y", "NX", "EX", "10"), "OK");
  assert.deepEqual(run(s, "MGET", "a", "nope", "b"), ["1", null, "y"]);
  assert.equal(run(s, "INCRBY", "n", 5), 5);
  assert.equal(run(s, "INCR", "n"), 6);
  assert.equal(run(s, "DEL", "a", "nope"), 1);
  assert.equal(run(s, "EXISTS", "a", "b"), 1);
  // SET without EX takes the expiry off
  run(s, "SET", "b", "z");
  now += 1e9;
  assert.equal(run(s, "GET", "b"), "z");
});

test("locks are let go after a few seconds, whatever they ask for", () => {
  let now = 0;
  const s = new Store(":memory:", { now: () => now });
  assert.equal(run(s, "SET", "surf:momentum:1:lock", "1", "NX", "EX", "18"), "OK");
  assert.equal(run(s, "SET", "surf:momentum:1:lock", "1", "NX", "EX", "18"), null);
  now += 4000;
  assert.equal(run(s, "SET", "surf:momentum:1:lock", "1", "NX", "EX", "18"), "OK");
});

test("hashes: flat HGETALL, HMGET with gaps, HDEL, expiry", () => {
  let now = 0;
  const s = new Store(":memory:", { now: () => now });
  assert.equal(run(s, "HSET", "h", "a", 1, "b", "two"), 2);
  assert.equal(run(s, "HSET", "h", "a", "uno", "c", "3"), 1);
  assert.deepEqual(run(s, "HGETALL", "h"), ["a", "uno", "b", "two", "c", "3"]);
  assert.deepEqual(run(s, "HMGET", "h", "b", "x"), ["two", null]);
  assert.deepEqual(run(s, "HMGET", "none", "b"), [null]);
  assert.deepEqual(run(s, "HGETALL", "none"), []);
  assert.equal(run(s, "HSETNX", "h", "a", "no"), 0);
  assert.equal(run(s, "HINCRBY", "h", "n", 4), 4);
  assert.equal(run(s, "HDEL", "h", "a", "zzz"), 1);
  assert.equal(run(s, "EXPIRE", "h", "5"), 1);
  assert.equal(run(s, "EXPIRE", "h", "50", "NX"), 0);
  now = 5000;
  assert.deepEqual(run(s, "HGETALL", "h"), []);
  // (a key that ran out comes back empty, not with its old fields)
  run(s, "HSET", "h", "new", "1");
  assert.deepEqual(run(s, "HGETALL", "h"), ["new", "1"]);
  run(s, "HDEL", "h", "new");
  assert.equal(run(s, "EXISTS", "h"), 0);
});

test("lists and SCAN", () => {
  const s = new Store(":memory:");
  run(s, "LPUSH", "l", "a");
  run(s, "LPUSH", "l", "b", "c");
  assert.deepEqual(run(s, "LRANGE", "l", 0, -1), ["c", "b", "a"]);
  run(s, "LTRIM", "l", 0, 1);
  assert.deepEqual(run(s, "LRANGE", "l", 0, -1), ["c", "b"]);
  run(s, "SET", "surf:momentum:5", "x");
  assert.deepEqual(run(s, "SCAN", "0", "MATCH", "surf:momentum:*", "COUNT", "500"), ["0", ["surf:momentum:5"]]);
});

test("a command that fails doesn't take the others with it; unknown ones say so", () => {
  const s = new Store(":memory:");
  const out = s.run([["SET", "a", "1"], ["HGET", "a", "f"], ["FLUSHALL"], ["constructor"], ["GET", "a"]]);
  assert.equal(out[0].result, "OK");
  assert.match(out[1].error, /WRONGTYPE/);
  assert.match(out[2].error, /unknown/);
  assert.match(out[3].error, /unknown/);
  assert.equal(out[4].result, "1");
});

test("everything is still there after closing the app, minus what ran out", () => {
  const file = join(mkdtempSync(join(tmpdir(), "surf-")), "surf.db");
  let now = 1e12;
  let s = new Store(file, { now: () => now });
  run(s, "HSET", "keep", "a", "1");
  run(s, "SET", "gone", "1", "EX", "1");
  s.saveAnswer("/x", { at: now, fresh: 5, stale: 10, body: Buffer.from("hi") });
  s.close();
  now += 2000;
  s = new Store(file, { now: () => now });
  assert.deepEqual(run(s, "HGETALL", "keep"), ["a", "1"]);
  assert.equal(run(s, "GET", "gone"), null);
  assert.equal(Buffer.from(s.answer("/x").body).toString(), "hi");
  s.close();
});
