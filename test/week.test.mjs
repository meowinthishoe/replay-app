// What came with 1.15.0: my notes on the second screen, tonight for two, my week, and newer versions of ported maps.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { KsfNow } from "../src/ksf-now.js";
import { Mine } from "../src/mine.js";
import { Ported, fileOf, look, porter, sameAs, unfixed } from "../src/ported.js";
import { forTwo, tierOf } from "../src/two.js";
import { monday } from "../src/hours.js";
import { progress } from "../src/target.js";
import { dated, gains, moved, span, spans, totalAt, yearGain } from "../src/week.js";

const DAY = 86400000, settings = (d = {}) => ({ get: (k) => d[k], set: (c) => Object.assign(d, structuredClone(c)), d });

test("the second screen has my notes on the map, also the ones under its other name", async () => {
  const world = { map: "surf_mesa_fixed" }, me = { steam: "76561197960265733", name: "x" }, T = Date.now();
  const s = settings({ me, screenGame: "ksf", notes: { surf_mesa: { text: "stay high\non 3 ", at: 1 }, surf_b: { text: " ", at: 1 } } });
  const page = () => `{"serverID":1,"name":"EU","ip":"1.2.3.4","port":27001,"map":"${world.map}","isLinear":true,"tier":2,"cp_count":4,"time_left":900,"updated":${Math.round(T / 1000)},"playerCount":1,"private":false,"players":[{"player_id":1,"steamid":"STEAM_0:1:2","playername":"x","rank":1,"timeconnected":60,"zone":1}]}`;
  let now = T;
  const ksf = new KsfNow({ settings: s, now: () => now, connect: async () => page(), times: async () => ({ maps: [], zones: {}, stats: null }) });
  const m = new Mine({ settings: s, library: { runs: [], find: () => null, before: () => null }, practice: { items: [] }, study: null, ksf, now: () => now });
  const see = async () => {
    for (let i = 0; i < 4; i++) await m.screen(), await new Promise((r) => setTimeout(r, 2));
    return (await m.screen()).note;
  };
  assert.equal(await see(), "stay high\non 3");
  world.map = "surf_b";
  now += 120000;
  assert.equal(await see(), null);
});

test("tonight for two: what neither has finished, no harder than both can, and close times", () => {
  const all = [...Array.from({ length: 14 }, (_, i) => ({ map: `surf_${i}`, tier: i < 7 ? 1 : 2, finishers: i })), { map: "surf_Easy", tier: 1, finishers: 900 }, { map: "surf_new", tier: 2, finishers: 50 }, { map: "surf_step", tier: 3, finishers: 999 }, { map: "surf_hard", tier: 6, finishers: 9999 }];
  const set = (n) => new Set(Array.from({ length: n }, (_, i) => `surf_${i}`));
  assert.deepEqual([tierOf(all, set(3)), tierOf(all, set(7)), tierOf(all, set(12))], [1, 1, 2]);
  const both = [{ map: "surf_1", tier: 1, me: 50, diff: 1 }, { map: "surf_2", tier: 1, me: 50, diff: -0.1 }, { map: "surf_3", tier: 1, me: 50, diff: 9 }, { map: "surf_4", tier: 1, me: 50, diff: 0 }];
  const d = forTwo({ all, me: set(14), them: set(12), both }, { name: "bob", game: "ksf" });
  assert.deepEqual(d.next.map((x) => x.map), ["surf_Easy", "surf_new", "surf_step"], "what both can first, one tier up after it, and nothing far too hard");
  assert.equal(d.next[0].why, "neither you nor bob has finished it · t1");
  assert.deepEqual(d.improve.map((x) => x.why), ["you and bob have the same time · t1", "you're 0.100 s ahead of bob · t1", "bob is 1.000 s ahead of you · t1"]);
  const only = forTwo({ all, me: set(14), them: set(12), both }, { name: "bob", game: "ksf", only: new Set(["surf_hard", "surf_1"]) });
  assert.deepEqual([only.next.map((x) => x.map), only.improve.map((x) => x.map)], [["surf_hard"], ["surf_1"]], "from one of my lists: all that's on it");
});

test("my week: what was new in it, next to the week before", () => {
  const now = new Date(2026, 5, 20, 12).getTime(), at = (days) => now - days * DAY, run = (map, time, days, track = "main") => ({ map, time, track, date: at(days) });
  const runs = [run("surf_a", 60, 30), run("surf_a", 58, 10), run("surf_a", 59, 9), run("surf_a", 50, 3), run("surf_b", 40, 2), run("surf_b", 39, 1), run("surf_a", 5, 1, "s1"), run("surf_a", 4, 1, "s1"), run("surf_c", 9, -1)];
  const [a, b] = spans(now).map((s) => span(runs, [{ map: "surf_K", date: at(4) }], s));
  assert.deepEqual(a, { runs: 5, maps: 3, days: 4, pbs: 2, firsts: 1, ksf: 1, improved: { map: "surf_a", from: 58, to: 50 } });
  assert.deepEqual(b, { runs: 2, maps: 1, days: 2, pbs: 1, firsts: 0, ksf: 0, improved: { map: "surf_a", from: 60, to: 58 } });
  const history = [["2026-06-01", 100], ["2026-06-12", 150], ["2026-06-19", 400]];
  assert.deepEqual([totalAt(history, at(7)), totalAt(history, new Date(2026, 4, 1))], [150, null]);
  assert.deepEqual(gains({ week: 260, history, total: 410 }, now), [260, 50]);
  assert.deepEqual(gains({ history, total: 410 }, now), [260, 50]);
  assert.deepEqual(gains({ history: [], total: 5 }, now), [null, null]);
  assert.deepEqual(moved([{ map: "a", from: "g5", to: "g4", points: 5, mine: true }, { map: "b", from: null, to: "g4", points: 5, mine: true }, { map: "c", from: "g3", to: "g4", points: -5, mine: false }]), [{ map: "a", from: "g5", to: "g4", points: 5 }]);
});

test("this week's target: points count from monday here, though the days they're saved by end at midnight UTC", () => {
  const HOUR = DAY / 24, now = new Date(2026, 5, 17, 12).getTime(), start = monday(now);
  // (100 on each of these: the hour before the week, the hour after, and one long before)
  const pbs = [start - 9 * DAY, start - HOUR, start + HOUR].map((date) => ({ date, points: 100 }));
  const history = Array.from({ length: 12 }, (_, i) => Math.floor(now / DAY) - 11 + i).map((d) => [new Date(d * DAY).toISOString().slice(0, 10), pbs.filter((g) => g.date < (d + 1) * DAY).length * 100]);
  const have = (points) => progress({ kind: "momentum", n: 500 }, { runs: [], points: { momentum: { total: 300, history, dated: points } } }, now).have;
  assert.equal(have(pbs), 100);
  // (days nothing was saved on, like when the app wasn't opened)
  assert.equal(progress({ kind: "momentum", n: 500 }, { runs: [], points: { momentum: { total: 300, history: history.slice(0, 4), dated: pbs } } }, now).have, 100);
  // the same day by UTC, whatever the time is here: 8:30 pm on a sunday in new york
  const at = Date.UTC(2026, 5, 15, 4), sunday = Date.UTC(2026, 5, 15, 0, 30), days = [["2026-06-13", 1000], ["2026-06-14", 1000], ["2026-06-15", 1500]];
  assert.equal(totalAt(days, at, [{ date: sunday, points: 500 }]), 1500);
  // and early on a monday in sydney, which is a sunday there
  assert.equal(totalAt([["2026-06-13", 1000], ["2026-06-14", 1500]], Date.UTC(2026, 5, 14, 14), [{ date: Date.UTC(2026, 5, 14, 20), points: 500 }]), 1000);
});

test("what my newest pbs brought, with when", () => {
  const p = { gained: { week: { changes: [{ map: "surf_A", points: 5, mine: true }, { map: "surf_b", points: -3, mine: false }, { map: "surf_c", points: 7, mine: true }, { map: "surf_gone", points: 9, mine: true }] } } };
  const rows = [{ map: "surf_a", date: 1 }, { map: "surf_b", date: 2 }, { map: "surf_C", date: 3 }], recent = [{ map: "surf_c", date: 3, pbGainBy: { mm: { gain: 8 } } }, { map: "surf_d", date: 4, pbGainBy: {} }];
  assert.deepEqual(dated({ recent, p, rows, sys: "mm" }), [{ date: 1, points: 5 }, { date: 3, points: 8 }]);
  assert.deepEqual(dated({ p: null, sys: "mm" }), []);
});

test("my year's points: from january 1, also for the years before", () => {
  const p = { total: 9100, estUntil: "2026-12-06", history: [["2026-05-18", 51], ["2026-12-30", 8936], ["2027-01-02", 9000]] }, jan = new Date(2027, 0, 5, 12).getTime(), dec = new Date(2026, 11, 28, 12).getTime();
  assert.deepEqual([yearGain(p, 2027, jan), yearGain(p, 2026, jan), yearGain(p, 2025, jan)], [164, 8936, null]);
  assert.equal(yearGain({ ...p, total: 8936, history: p.history.slice(0, 2) }, 2026, dec), 8936, "the first year: there was nothing before the first pb");
  assert.equal(yearGain({ ...p, estUntil: null }, 2026, jan), null, "the days only start when the app did: not known");
  assert.equal(yearGain({ total: 10, estUntil: "2026-12-06", history: [["2023-06-01", 5], ["2026-12-30", 9]] }, 2023, jan), null, "older days aren't kept");
  assert.deepEqual([yearGain(null, 2027, jan), yearGain({ total: null, history: p.history }, 2027, jan), yearGain({ total: 5 }, 2027, jan)], [null, null, null]);
});

// ── ported maps ──
const zones = (n, at = 1) => `{"formatVersion":1,"dataTimestamp":${at},"n":${n}}`;
function game(t) {
  const dir = mkdtempSync(join(tmpdir(), "surf-ported-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "maps/zones/local"), { recursive: true });
  const put = (map, z, bsp = "VBSP") => (z != null && writeFileSync(fileOf(dir, map).zones, z), bsp && writeFileSync(fileOf(dir, map).bsp, bsp));
  return { dir, put };
}
const sha = async (text) => (await import("node:crypto")).createHash("sha1").update(text).digest("hex");
function rig(t) {
  const g = game(t), said = [], world = { momentum: {}, makes: {}, by: "p1", asked: 0, made: 0, now: 100 * DAY }, s = settings();
  const p = new Ported({
    settings: s, now: () => world.now, tell: (x) => said.push(x), game: async () => g.dir, known: async () => new Set(["surf_old", "surf_mesa_fixed"]), by: async () => world.by,
    look: (what) => (world.asked++, look(what, { catalog: new Map([["surf_k", [1, 1, 1]], ["surf_old", [1, 1, 1]], ["surf_mesa_fixed", [1, 1, 1]]]), porter: world.by, lookup: async (n) => { if (world.down) throw new Error("down"); return world.momentum[n] || null; }, make: async (n) => (world.made++, world.makes[n] || null) })),
  });
  return { ...g, p, s, said, world };
}

test("a ported map with newer zones: told once, updated by its button without a question, and then it's fine", async (t) => {
  const { p, put, dir, said, world } = rig(t);
  put("surf_k", zones(1, 5));
  put("surf_mine", zones(1)); // (not ksf's, and not put there by the app)
  put("surf_nobsp", zones(1), null);
  await p.put("surf_k", dir);
  await p.check();
  assert.deepEqual([(await p.view()).n, (await p.view()).news, world.made], [1, [], 0], "what this Surfport made isn't looked at");
  assert.deepEqual((await p.view()).maps, [{ map: "surf_k", at: world.now }], "all of them are listed");
  // the same zones, made again by a newer one
  Object.assign(world, { by: "p2", now: world.now + 2 * DAY, makes: { surf_k: sameAs(zones(1, 999)) } });
  await p.check();
  assert.deepEqual([(await p.view()).news.length, world.made], [0, 1]);
  await p.check({ now: true });
  assert.equal(world.made, 1, "not made again for the same file");
  // other ones
  Object.assign(world, { by: "p3", now: world.now + 2 * DAY, makes: { surf_k: sameAs(zones(2)) } });
  await p.check();
  await p.check({ now: true });
  const { news } = await p.view();
  assert.deepEqual([news.map((x) => [x.map, x.state, x.own]), said.map((x) => x.title)], [[["surf_k", "zones", false]], ["there's a newer surf_k"]]);
  assert.equal(p.may("surf_k"), false);
  await p.view({ update: "surf_k" });
  assert.deepEqual([p.may("surf_k"), p.may("surf_old")], [true, false]);
  world.now += 11 * 60000;
  assert.equal(p.may("surf_k"), false, "not for ever");
  put("surf_k", zones(2));
  await p.put("surf_k", dir);
  assert.deepEqual((await p.view()).news, []);
  // once a day
  const n = world.asked;
  await p.check();
  assert.equal(world.asked, n);
});

test("ported maps: Momentum's own versions, zones I changed myself, and nothing known", async (t) => {
  const { p, put, dir, said, world } = rig(t);
  put("surf_k", zones(1));
  await p.put("surf_k", dir);
  world.momentum.surf_k = { id: "v1", bsp: await sha("VBSP"), zones: await sha(zones(1)) };
  await p.check({ now: true });
  assert.deepEqual((await p.view()).news, []);
  world.momentum.surf_k.zones = "other";
  await p.check({ now: true });
  assert.deepEqual((await p.view()).news.map((x) => [x.state, x.own]), [["zones", false]]);
  // Momentum isn't answering: what's known stays
  world.down = true;
  const { at } = await p.view();
  world.now += 2 * DAY;
  await p.check();
  const { news, failed, at: then } = await p.view();
  assert.deepEqual([news.length, failed, then], [1, 1, at], "that isn't a look, so it's tried again soon");
  world.down = false;
  await p.check();
  assert.deepEqual([(await p.view()).failed, (await p.view()).at], [0, world.now]);
  world.momentum.surf_k.bsp = "new";
  put("surf_k", zones(7));
  await p.check({ now: true });
  assert.deepEqual((await p.view()).news.map((x) => [x.state, x.own]), [["map", true]]);
  await p.view({ update: "surf_k" });
  assert.equal(p.may("surf_k"), false, "zones of my own are asked about");
  assert.equal(said.length, 1, "and not told about");
  // from before the app kept what it ported, and one Momentum gets later under its own name
  put("surf_mesa_fixed", zones(1));
  world.makes.surf_mesa_fixed = sameAs(zones(1));
  await p.check({ now: true });
  assert.equal((await p.view()).news.length, 1);
  world.momentum.surf_mesa = { id: "m1", bsp: "x", zones: "y" };
  await p.check({ now: true });
  await p.check({ now: true });
  assert.deepEqual((await p.view()).news.find((x) => x.map === "surf_mesa_fixed").as, "surf_mesa");
  put("surf_mesa", zones(3));
  await p.put("surf_mesa", dir);
  assert.equal((await p.view()).news.length, 1);
});

test("ported maps: off in the settings, or without the game, nothing is looked at", async (t) => {
  const { p, put, s, world } = rig(t);
  put("surf_old", zones(1));
  s.set({ alerts: { ports: false } });
  await p.check();
  assert.equal(world.asked, 0);
  p.game = async () => null;
  assert.deepEqual([(await p.view()).found, (await p.view()).n], [false, 0]);
});

test("Surfport's own code, for a file that's there already: its booster fix doesn't count", async () => {
  const added = '"OnEndTouch" "!self,Disable,,0,-1"\n"OnEndTouch" "!self,Enable,,1,-1"\n', text = `{\n"classname" "trigger_multiple"\n${added}}`, bsp = Buffer.alloc(16 + text.length);
  bsp.writeInt32LE(16, 8);
  bsp.writeInt32LE(text.length, 12);
  bsp.write(text, 16, "latin1");
  const out = Buffer.from(unfixed(bsp)).toString("latin1", 16);
  assert.deepEqual([out.length, out.includes("OnEndTouch"), out.trim().endsWith("}")], [text.length, false, true]);
  const p = await porter({ API: "x", get: async (url) => { if (url.includes("surf_no")) throw Object.assign(new Error("404"), { status: 404 }); return { name: "surf_a", status: 0, currentVersion: { id: "v", bspHash: "b", zoneHash: "z" } }; } });
  assert.deepEqual([p.catalog.size > 900, await p.lookup("surf_no"), await p.lookup("surf_a"), await p.lookup("surf_other")], [true, null, { id: "v", bsp: "b", zones: "z" }, null]);
});
