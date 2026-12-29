import { test } from "node:test";
import assert from "node:assert/strict";
import { background, call, gate, kind } from "../src/gate.js";

const at = (what) => `https://api.momentum-mod.org/v1/runs?${what}`;

// a pretend clock and a pretend Momentum that counts like the real one
function rig({ minute = 200, second = 20, takes = 50 } = {}) {
  let t = 1e12;
  const due = [], seen = [], refused = [];
  const later = (fn, ms) => (due.push({ at: t + ms, fn }), due.at(-1));
  let start = 0, used = 0, sec = [];
  const fetch = (url) =>
    new Promise((resolve) => {
      if (t - start >= 60000) [start, used] = [t, 0];
      sec = sec.filter((x) => t - x < 1000);
      const reset = String(Math.ceil((start + 60000 - t) / 1000));
      let res;
      if (used >= minute) res = new Response(null, { status: 429, headers: { "retry-after-long": reset } });
      else if (sec.length >= second) res = new Response(null, { status: 429, headers: { "retry-after-short": "1" } });
      else {
        used++;
        sec.push(t);
        seen.push({ url, at: t });
        res = new Response("{}", { headers: { "x-ratelimit-remaining-long": String(minute - used), "x-ratelimit-reset-long": reset } });
      }
      if (res.status === 429) refused.push(url);
      later(() => resolve(res), takes);
    });
  const run = async (until) => {
    for (let i = 0; i < 20000 && !until(); i++) {
      await new Promise((r) => setImmediate(r));
      due.sort((a, b) => a.at - b.at);
      const next = due.shift();
      if (!next) continue;
      t = Math.max(t, next.at);
      next.fn();
    }
    await new Promise((r) => setImmediate(r));
  };
  return { ask: gate(fetch, { now: () => t, later }), run, seen, refused, use: (n) => ((start = t), (used = n)), clock: () => t };
}

test("300 requests at once: all answered, only a few refused, never too many a second", async () => {
  const r = rig();
  let done = 0;
  for (let i = 0; i < 300; i++) r.ask(at(`u${i}`)).then((res) => res.ok && done++);
  await r.run(() => done === 300);
  assert.equal(done, 300);
  // (the few that try whether another of its servers has some left)
  assert.ok(r.refused.length <= 25, `${r.refused.length} refused`);
  for (const s of r.seen) assert.ok(r.seen.filter((x) => x.at >= s.at && x.at < s.at + 1000).length <= 20);
});

test("background work leaves room, and what's on screen goes ahead of it", async () => {
  const r = rig();
  let quiet = 0, asked = null;
  background.run(true, () => {
    for (let i = 0; i < 180; i++) r.ask(at(`b${i}`)).then(() => quiet++);
  });
  await r.run(() => quiet >= 125);
  const t = r.clock();
  r.ask(at("screen")).then(() => (asked = r.clock()));
  await r.run(() => asked);
  assert.ok(asked - t < 1500, `took ${asked - t} ms`);
  const first = r.seen[0].at;
  assert.ok(r.seen.filter((s) => s.url.includes("?b") && s.at < first + 59000).length <= 131);
  await r.run(() => quiet === 180);
  assert.equal(quiet, 180);
});

test("a page that asks a lot leaves room for the next click, and gets everything in the end", async () => {
  const r = rig();
  let many = 0, asked = null;
  call.run(new Map(), () => {
    for (let i = 0; i < 300; i++) r.ask(at(`m${i}`)).then(() => many++);
  });
  await r.run(() => many >= 170);
  const t = r.clock();
  call.run(new Map(), () => r.ask(at("click"))).then(() => (asked = r.clock()));
  await r.run(() => asked);
  assert.ok(asked - t < 1500, `took ${asked - t} ms`);
  await r.run(() => many === 300);
  assert.equal(many, 300);
  assert.equal(r.refused.length, 0);
});

test("something else used the minute up: waits for the next one and asks again", async () => {
  const r = rig();
  r.use(200);
  let res = null;
  const t = r.clock();
  r.ask(at("late")).then((x) => (res = x));
  await r.run(() => res);
  assert.equal(res.status, 200);
  assert.ok(r.refused.length <= 25, `${r.refused.length} refused`);
  assert.ok(r.clock() - t >= 59000 && r.clock() - t < 63000);
});

test("what goes last doesn't wait for long once somebody waits for it", async () => {
  const time = async (hurry) => {
    const r = rig();
    r.use(140); // (most of the minute is used up)
    let done = 0;
    const all = Promise.all(Array.from({ length: 25 }, (_, i) => r.ask(at(`l${i}`), { priority: "low" }).then(() => done++))), t = r.clock();
    if (hurry) r.ask.hurry(() => all);
    await r.run(() => done === 25);
    return [r.clock() - t, r.refused.length];
  };
  const [slow, quick] = [await time(false), await time(true)];
  assert.ok(quick[0] < 5000 && slow[0] > 20000, `${quick[0]} ms, and ${slow[0]} ms without`);
  assert.equal(quick[1], 0);
});

test("each kind of question has its own allowance", async () => {
  assert.equal(kind("https://api.momentum-mod.org/v1/maps/5/leaderboard?take=1"), "v1/maps/*/leaderboard");
  assert.equal(kind("https://api.momentum-mod.org/v1/maps?take=1"), "v1/maps");
  assert.equal(kind("https://api.momentum-mod.org/v1/maps/surf_x"), kind("https://api.momentum-mod.org/v1/maps/7?expand=stats"));
  const r = rig({ minute: 1e9 });
  let done = 0;
  for (let i = 0; i < 180; i++) for (const what of ["maps", "runs"]) r.ask(`https://api.momentum-mod.org/v1/${what}?${i}`).then(() => done++);
  const t = r.clock();
  await r.run(() => done === 360);
  assert.ok(r.clock() - t < 30000, `took ${r.clock() - t} ms`);
});

test("answers that don't say what's left don't stop the queue for good", async () => {
  let t = 1e12, n = 0;
  const due = [];
  const ask = gate(async () => new Response("{}"), { now: () => t, later: (fn, ms) => (due.push({ at: t + ms, fn }), due.at(-1)) });
  for (let i = 0; i < 450; i++) background.run(true, () => ask(at(i)).then(() => n++));
  for (let i = 0; i < 5000 && n < 450; i++) {
    await new Promise((r) => setImmediate(r));
    due.sort((a, b) => a.at - b.at);
    const next = due.shift();
    if (next) t = Math.max(t, next.at), next.fn();
  }
  assert.equal(n, 450);
});

test("one of Momentum's servers says no: what's on screen gets through on the other one, what nobody waits for doesn't ask", async () => {
  let t = 1e12, turn = 0;
  const due = [], asked = [], later = (fn, ms) => (due.push({ at: t + ms, fn }), due.at(-1));
  // (every other request goes to the one that has none left for 45 seconds)
  const ask = gate((url) => new Promise((resolve) => {
    asked.push(url);
    const no = turn++ % 2 === 0;
    later(() => resolve(new Response(no ? null : "{}", no ? { status: 429, headers: { "retry-after-long": "45" } } : { headers: { "x-ratelimit-remaining-long": "190", "x-ratelimit-reset-long": "55" } })), 100);
  }), { now: () => t, later });
  const run = async (until) => {
    for (let i = 0; i < 20000 && !until(); i++) {
      await new Promise((r) => setImmediate(r));
      due.sort((a, b) => a.at - b.at);
      const next = due.shift();
      if (next) (t = Math.max(t, next.at)), next.fn();
    }
  };
  let front = 0, quiet = 0, last = 0;
  ask(at("first")).then(() => front++);
  await run(() => front === 1);
  background.run(true, () => ask(at("quiet")).then(() => quiet++));
  for (let i = 0; i < 4; i++) ask(at(`click${i}`)).then(() => (front++, (last = t)));
  await run(() => front === 5);
  assert.ok(last - 1e12 < 8000, `took ${last - 1e12} ms`);
  await run(() => asked.includes(at("quiet")));
  assert.ok(t - 1e12 >= 45000, "not before the minute is over");
});

test("a minute that's really used up: what's on screen is only tried a few times until it's over", async () => {
  const r = rig();
  r.use(200);
  let done = 0;
  for (let i = 0; i < 5; i++) r.ask(at(`a${i}`)).then((res) => res.ok && done++);
  const from = r.clock();
  await r.run(() => done === 5);
  assert.equal(done, 5);
  assert.ok(r.clock() - from < 63000, `${r.clock() - from} ms`);
  assert.ok(r.refused.length <= 25, `${r.refused.length} refused`);
});

test("a connection that breaks off is asked once more for who's waiting, and not for what nobody waits for", async () => {
  const seen = [];
  const ask = gate(async (url) => {
    seen.push(url);
    if (seen.filter((u) => u === url).length === 1 || /down/.test(url)) throw new Error("net::ERR_CONNECTION_RESET");
    return new Response("{}");
  });
  assert.equal((await ask(at("once"))).status, 200);
  await assert.rejects(ask(at("down")), /RESET/);
  await assert.rejects(background.run(true, () => ask(at("quiet"))), /RESET/);
  await assert.rejects(ask(at("post"), { method: "POST" }), /RESET/);
  assert.deepEqual(["once", "down", "quiet", "post"].map((x) => seen.filter((u) => u === at(x)).length), [2, 2, 1, 1]);
});

test("priority low goes last, leaves half of the minute, and then goes on slowly", async () => {
  const r = rig();
  let low = 0, front = 0;
  for (let i = 0; i < 150; i++) r.ask(at(`low=${i}`), { priority: "low" }).then(() => low++);
  await r.run(() => low >= 85);
  const from = r.clock();
  for (let i = 0; i < 80; i++) r.ask(at(`front=${i}`)).then(() => front++);
  await r.run(() => front >= 75);
  assert.ok(r.clock() - from < 10000, `didn't wait for the minute to end (${r.clock() - from} ms)`);
  assert.ok(low <= 105, `${low} low ones`);
  await r.run(() => low === 150);
  assert.equal(low, 150);
  assert.equal(r.refused.length, 0);
});

test("priority low gets there too when Momentum always says little is left", async () => {
  const r = rig();
  r.use(100);
  let low = 0;
  for (let i = 0; i < 25; i++) r.ask(at(`low=${i}`), { priority: "low" }).then(() => low++);
  const from = r.clock();
  await r.run(() => low >= 20);
  assert.ok(r.clock() - from < 30000, `${r.clock() - from} ms`);
});
