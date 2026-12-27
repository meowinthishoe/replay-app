// What came with 1.19.0: problem reports, the time I'd likely get on a map, and the points plan while ranks are missing
import { test } from "node:test";
import assert from "node:assert/strict";
import { quarters, strung, usualHere, wholeRun } from "../src/predict.js";
import { afterCrash, stopped, troubles, watched, wrongWith } from "../src/trouble.js";
import { Reports, clean, expected, isAnswer, pageName } from "../src/reports.js";

const setup = (data = {}, post) => {
  const sent = [], kept = { reports: false, reported: null, ...data }, clock = { now: Date.UTC(2026, 11, 25, 12) };
  const settings = { get: (k) => kept[k], set: (c) => Object.assign(kept, c) };
  const r = new Reports({ settings, post: post || (async (x) => void sent.push(x)), version: "1.19.0", os: "windows 11 x64", home: "C:\\Users\\Somebody", now: () => clock.now });
  return { r, sent, kept, clock };
};
const settle = () => new Promise((done) => setTimeout(done, 5));

test("a report says nothing about who somebody is", () => {
  assert.equal(clean("can't open C:\\Users\\Somebody\\x.mtv", "C:\\Users\\Somebody"), "can't open ~\\x.mtv");
  assert.equal(clean("ENOENT /home/other/.config/a and C:/Users/Else/b"), "ENOENT /home/…/.config/a and C:/Users/…/b");
  assert.equal(clean("76561198000000000 and STEAM_0:1:12345"), "(a steam id) and (a steam id)");
  assert.equal(pageName("https://www.ibemeowing.xyz/surf?stats=somebody&alone"), "/surf?stats&alone");
  assert.equal(pageName("https://www.ibemeowing.xyz/surf/map/surf_x"), "/surf/map/surf_x");
  assert.equal(pageName(""), "");
});

test("what's behind an error: who didn't answer, not the address", async () => {
  const said = new Set(), ask = watched(async (u) => {
    if (/reset/.test(u)) throw new Error("net::ERR_CONNECTION_RESET");
    return new Response(null, { status: /busy/.test(u) ? 429 : /none/.test(u) ? 404 : 200 });
  });
  await troubles.run(said, async () => {
    for (const x of ["busy", "none", "fine", "reset"]) await ask(`https://api.momentum-mod.org/v1/users/somebody/${x}`).catch(() => {});
  });
  assert.deepEqual([...said], ["api.momentum-mod.org answered 429", "api.momentum-mod.org: net::ERR_CONNECTION_RESET"]);
  const of = (d) => Buffer.from(JSON.stringify(d));
  assert.equal(wrongWith({ body: of({ error: "Couldn't read the group times right now." }), wrong: ["api.momentum-mod.org answered 429"] }), "Couldn't read the group times right now., api.momentum-mod.org answered 429");
  assert.equal(wrongWith({ status: 502, body: of({ error: "ksf.surf isn't answering" }) }), "ksf.surf isn't answering");
  assert.equal(wrongWith({ body: of({ map: "surf_x" }), wrong: ["ksf.surf answered 503"] }), null);
  assert.equal(wrongWith({ body: of({ error: "Momentum has no surf map called x." }) }), null);
  assert.equal(wrongWith({ file: "x.bin" }), null);
});

test("a process that stopped: a reset graphics card is said, with which card and driver", () => {
  const gone = { type: "GPU", name: "GPU", reason: "crashed", exitCode: 34 };
  const card = { gpuDevice: [{ active: false, vendorId: 0x8086, deviceId: 0x46a6 }, { active: true, vendorId: 0x10de, deviceId: 0x2684, driverVersion: "32.0.15.6094" }] };
  assert.equal(stopped(gone, card), "a background process (GPU) stopped: crashed, 34, the graphics card was reset, card 10de:2684 driver 32.0.15.6094");
  assert.equal(stopped(gone), "a background process (GPU) stopped: crashed, 34, the graphics card was reset");
  assert.equal(stopped({ ...gone, exitCode: 11 }, { gpuDevice: [{ vendorId: 0, deviceId: 0 }] }), "a background process (GPU) stopped: crashed, 11");
  assert.equal(stopped({ type: "Utility", name: "Network Service", reason: "oom", exitCode: 34 }), "a background process (Network Service) stopped: oom, 34");
});

test("off: nothing goes by itself, the button sends it with what was before", async () => {
  const { r, sent } = setup();
  r.note("/api/surf: momentum mod answered 500", "https://www.ibemeowing.xyz/surf");
  assert.equal(r.saw("a page: TypeError: x is not a function"), false);
  assert.match(r.open.what, /TypeError/);
  await settle();
  assert.equal(sent.length, 0);
  await r.send({ note: "i pressed it" });
  assert.deepEqual([sent[0].what, sent[0].note, sent[0].auto, sent[0].version, sent[0].log.length], ["a page: TypeError: x is not a function", "i pressed it", false, "1.19.0", 1]);
  assert.equal(r.open, null);
  // (one the page shows has its button there, not in the sidebar)
  r.saw("couldn't load it :( bad", { seen: true });
  assert.equal(r.open, null);
  await r.send({ what: "couldn't load it :( bad", page: "https://www.ibemeowing.xyz/surf?points-plan" });
  assert.equal(sent[1].page, "/surf?points-plan");
});

test("a report that couldn't be sent stays offered", async () => {
  const { r } = setup({}, async () => { throw new Error("no"); });
  r.saw("it broke");
  await assert.rejects(r.send(), /no/);
  assert.equal(r.open.what, "it broke");
});

test("on: each problem once a day, ten at most, and nothing about the connection", async () => {
  const { r, sent, kept, clock } = setup({ reports: true });
  assert.equal(r.saw("it broke at 12"), true);
  r.saw("it broke at 13");
  await settle();
  r.saw("it broke at 14");
  await settle();
  assert.deepEqual([sent.length, sent[0].auto, r.open], [1, true, null]);
  for (const t of ["net::ERR_INTERNET_DISCONNECTED", "couldn't load that :( check the connection and try again", "couldn't find you :( nobody"]) assert.equal(r.saw(t), false);
  for (const c of "abcdefghijklmnop") r.saw(`broke: ${c}`);
  await settle();
  assert.equal(sent.length, 10);
  assert.equal(kept.reported.what.length, 10);
  clock.now += 86400000;
  assert.equal(r.saw("it broke at 12"), true);
  await settle();
  assert.equal(sent.length, 11);
});

test("on, but it couldn't be sent: tried again the next time", async () => {
  let n = 0;
  const { r, kept } = setup({ reports: true }, async () => { if (!n++) throw new Error("no"); });
  r.saw("it broke");
  await settle();
  assert.equal(kept.reported, null);
  r.saw("it broke");
  await settle();
  assert.deepEqual([n, kept.reported.what], [2, ["it broke"]]);
});

test("what's expected, and what's only an answer", () => {
  assert.ok(expected("momentum mod is busy right now :( try again in a minute") && !isAnswer("momentum mod is busy right now"));
  assert.ok(isAnswer("couldn't find that map :( momentum mod has no surf map called x"));
  assert.ok(!expected("couldn't make a plan :( Cannot read properties of undefined"));
});

test("the usual level on a tier, with the ones next to it when there's too little", () => {
  const row = (tier, level) => ({ tier, level }), rows = [1, 2, 3, 4, 5].map((l) => row(3, l));
  assert.deepEqual(usualHere(rows, 3), { level: 3, good: 2, bad: 4, n: 5, tiers: 0 });
  assert.equal(usualHere([...rows.slice(0, 4), row(4, 6)], 3).tiers, 1);
  assert.equal(usualHere(rows, 7), null);
  assert.equal(usualHere(rows, null), null);
});

test("a whole run from the stage pbs", () => {
  const map = (name, whole) => [["main", whole], ["s1", 10], ["s2", 12], ["s1", 11]].map(([track, time]) => ({ map: name, track, time }));
  const runs = ["a", "b", "c", "d", "e"].flatMap((m) => map(m, 26.4));
  assert.ok(Math.abs(strung(runs) - 1.2) < 1e-9);
  assert.equal(strung(runs.slice(0, 8)), 1.15);
  const pbs = [{ trackNum: 1, time: 20 }, { trackNum: 2, time: 30 }];
  assert.equal(wholeRun(2, pbs, runs).time, 60);
  assert.equal(wholeRun(2, pbs, runs, 70).time, 70);
  assert.deepEqual(wholeRun(3, pbs, runs), { done: 2, count: 3, sum: 50, time: null });
  assert.equal(wholeRun(0, [], runs), null);
});

test("the middle half of a small leaderboard", () => {
  assert.deepEqual(quarters(27), [7, 14, 21]);
  assert.deepEqual(quarters(1), [1, 1, 1]);
});

test("a page that keeps stopping: opened again twice, then the first page, then it's left alone until it's quiet", () => {
  const times = [];
  assert.deepEqual([0, 100, 200, 300, 400].map((t) => afterCrash(times, t)), ["again", "again", "home", "stop", "stop"]);
  assert.equal(afterCrash(times, 70000), "again");
  assert.equal(afterCrash(times, 70000 + 60000), "again");
});
