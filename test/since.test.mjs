import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Since, lostPlaces } from "../src/since.js";
import { newMaps, readRecords, recordsOf } from "../src/records.js";
import { PAGES, cleanNav, fullName, pageNamed, rail, sidebar, suggestPages } from "../src/sidebar.js";
import { needsMe } from "../src/links.js";
import { iconOf } from "../src/shell/icons.js";

const HOUR = 3600000, T = 1e12;

test("lost places: worse ones only, not where I have another time, the best ones first", () => {
  const p = (time, rank, group = null) => ({ time, rank, group });
  const was = { a: p("1", 40, "g2"), b: p("1", 1), c: p("1", 9), d: p("1", 40, "g2"), e: p("1", 500, "g4"), f: p("1", 3), gone: p("1", 1), up: p("1", 9) };
  const now = { a: p("1", 90, "g3"), b: p("1", 2), c: p("1", 12, "g1"), d: p("0.9", 60, "g3"), e: p("1", 520, "g4"), f: p("1", 5), up: p("1", 4) };
  const d = lostPlaces(was, now);
  assert.deepEqual(d.lost, [{ map: "b", before: "wr", now: "#2" }, { map: "f", before: "#3", now: "#5" }, { map: "c", before: "#9", now: "g1" }, { map: "a", before: "g2", now: "g3" }]);
  assert.deepEqual([d.maps, d.places], [5, 50 + 1 + 3 + 20 + 2]);
  assert.deepEqual(lostPlaces(null, now).lost, []);
});

const rig = (t) => {
  const dir = mkdtempSync(join(tmpdir(), "since-")), d = { me: { id: 1, steam: "7" }, told: {} }, world = { all: [], goals: {}, mine: null };
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let now = T;
  const rows = [{ map: "surf_new", time: "40", date: T + HOUR, rank: 3, vs: { diff: 1 } }, { map: "surf_old", time: "41", date: T - HOUR }];
  const make = () => new Since({
    file: join(dir, "places.json"), settings: { get: (k) => d[k], set: (x) => Object.assign(d, structuredClone(x)) }, now: () => now,
    ask: async (path) => (path.includes("all=1") ? { momentum: { maps: world.all } } : path.includes("goals=") ? { goals: world.goals } : path.includes("ksf-records") ? { maps: [{ map: "surf_k", time: "50", label: world.ksf || "rank 4" }] } : world.mine),
    following: { people: [{ name: "bob", avatar: null }], rows: (_p, g) => (g === "momentum" ? rows : []), refresh() {}, busy: null },
    alerts: { lookForMaps: async () => {} },
  });
  return { make, d, world, later: (ms) => (now += ms) };
};

test("since: a visit is a new one after four hours, and my places are compared with the ones from the visit before", async (t) => {
  const { make, d, world, later } = rig(t), s = make();
  world.all = [{ map: "surf_a", time: "30", rank: 10, group: null }, { map: "surf_b", time: "30", rank: null, group: null }];
  assert.equal(s.here(), false);
  assert.equal(s.at, null);
  assert.deepEqual((await s.places()).games, []);
  later(HOUR);
  assert.equal(s.here(), false); // (the same visit)
  later(5 * HOUR);
  const again = make(); // (the app was closed meanwhile)
  assert.equal(again.here(), true);
  assert.equal(again.at, T + HOUR);
  world.all[0] = { ...world.all[0], rank: 30, group: "g1" };
  world.ksf = "g2";
  for (let i = 0; i < 2; i++) { // (looking twice doesn't lose it)
    const { games, from } = await again.places();
    assert.equal(from, T);
    assert.deepEqual(games.map((g) => [g.game, g.lost]), [["momentum", [{ map: "surf_a", before: "#10", now: "g1" }]], ["ksf", [{ map: "surf_k", before: "#4", now: "g2" }]]]);
  }
  // somebody else uses the app: nothing to compare with
  d.me = { id: 2 };
  assert.deepEqual((await again.places()).games, []);
});

test("since: a game that takes long doesn't hold up the other, and ranks that aren't in yet aren't places I lost", async (t) => {
  const { make, world, later } = rig(t), s = make();
  world.all = [{ map: "surf_a", time: "30", rank: 10, group: null }, { map: "surf_c", time: "30", rank: 9, group: null }];
  s.here();
  await s.places();
  later(5 * HOUR);
  s.here();
  world.ksf = "g2";
  // momentum's never comes: ksf's are there, and it says that it isn't all
  const ask = s.ask, slow = Object.assign(s, { limit: 20, ask: (path) => (path.includes("all=1") ? new Promise(() => {}) : ask(path)) });
  const d = await slow.places();
  assert.deepEqual([d.late, d.failed, d.games.map((g) => [g.game, g.lost.length])], [true, false, [["ksf", 1]]]);
  // it comes, with one rank still being looked up
  s.ask = ask;
  world.all = [{ ...world.all[0], rank: null }, { ...world.all[1], rank: 50, group: "g1" }];
  const got = await s.places();
  assert.equal(got.late, false);
  assert.deepEqual(got.games[0].lost, [{ map: "surf_c", before: "#9", now: "g1" }]);
  // (and what's written down for the next time still has it)
  assert.equal(s.latest.momentum.surf_a.rank, 10);
});

test("since: pbs of the players followed and new maps from after the last visit only", async (t) => {
  const { make, d } = rig(t), s = make();
  d.told = { maps: { news: [{ map: "surf_x", at: T + 5 }, { map: "surf_y", at: T - 5 }] } };
  assert.deepEqual([s.people().pbs, (await s.maps()).maps], [[], []]); // (the first time)
  d.visit = { since: T, last: T };
  assert.deepEqual(s.people().pbs.map((r) => r.map), ["surf_new"]);
  assert.equal(s.people().beaten, 1);
  assert.deepEqual((await s.maps()).maps.map((m) => m.map), ["surf_x"]);
});

test("since: goals that are left, the closest first", async (t) => {
  const { make, d, world } = rig(t), s = make();
  assert.equal((await s.goals()).any, false);
  d.goals = { who: 1, sys: "mm", list: [{ id: "1", kind: "place", map: "surf_a", place: "g2" }, { id: "2", kind: "time", map: "surf_b", secs: 50 }, { id: "3", kind: "time", map: "surf_c", secs: 50 }, { id: "4", kind: "maps", value: 200 }, { id: "5", kind: "time", map: "surf_d", secs: 9 }] };
  world.goals = { "surf_a:g2": { done: false, pb: { secs: 60 }, target: { secs: 54 } }, surf_b: { pb: { secs: 50.5 } }, surf_c: { pb: null }, surf_d: { pb: { secs: 8 } } };
  world.mine = { momentum: { stats: { mapsCompleted: 190 }, points: {} } };
  assert.deepEqual((await s.goals()).goals.map((g) => [g.text, g.left]), [["under 50 on surf_b", "0.500 s to go"], ["finish 200 maps", "10 to go"], ["g2 on surf_a", "6.000 s to go"], ["under 50 on surf_c", "not finished yet"]]);
});

test("records: a run nobody had beaten yet, without the ones taken away or from the beta", async () => {
  assert.deepEqual(recordsOf([{ time: 9, date: 3 }, { time: 10, date: 1 }, { time: 9.5, date: 4 }, { time: 9, date: 5 }]).map((r) => r.date), [3, 1]);
  const run = (time, day, userID) => ({ time, createdAt: `2026-01-0${day}T00:00:00Z`, userID });
  const asked = [], get = async (url) => {
    asked.push(url);
    if (url.includes("/runs?")) return { totalCount: 6, data: [run(5, 6, 66), run(39, 6, 1), run(40, 5, 1), run(41, 4, 2), run(45, 3, 3), run(38.5, 2, 2)] };
    if (url.includes("userIDs=")) return { data: [{ userID: 1, time: 39, user: { alias: "ann" } }, { userID: 2, time: 41, user: { alias: "bob" } }, { userID: 3, time: 45, user: {} }, { userID: 9, time: 43, user: { alias: "me" } }].filter((e) => url.split("userIDs=")[1].split(",").includes(String(e.userID))) };
    return { id: 5, name: "surf_x", status: 0, submission: { dates: [{ status: 1, date: "2026-01-01" }, { status: 0, date: "2026-01-02T12:00:00Z" }] } };
  };
  const d = await readRecords({ map: "surf_x", me: 9, get });
  assert.deepEqual(d.records.map((r) => [r.time, r.name]), [[39, "ann"], [40, "ann"], [41, "bob"], [45, "player 3"]]);
  assert.deepEqual([d.mine, d.whole], [43, true]);
  assert.equal(asked.filter((url) => url.includes("userIDs=")).length, 1, "the ones behind a run that was taken away are asked about along with it");
});

test("new maps: none the first time, then only the ones that weren't there", async () => {
  const get = async (url) => (/maps\/3\?/.test(url) ? { leaderboards: [{ gamemode: 1, style: 0, type: 0, trackType: 0, trackNum: 1, tier: 4 }, ...[1, 2].map((n) => ({ gamemode: 1, style: 0, type: 0, trackType: 1, trackNum: n }))] } : { totalCount: 2, data: [{ id: 2, name: "surf_b", status: 0 }, { id: 3, name: "surf_c", status: 0 }, { id: 4, name: "surf_beta", status: 3 }] });
  assert.deepEqual(await newMaps({ get }), { ids: [2, 3], news: [] });
  // (1 isn't on the list any more: it isn't new when it's back)
  assert.deepEqual(await newMaps({ known: [1, 2], get }), { ids: [1, 2, 3], news: [{ id: 3, map: "surf_c", tier: 4, ranked: true, stages: 2 }] });
});

test("new maps: a lot at once are told in parts, and one that's on two pages once", async () => {
  const all = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: `surf_${i + 1}`, status: 0 })), get = async (url) => (url.includes("expand=leaderboards") ? { leaderboards: [{ gamemode: 1, style: 0, type: 0, trackType: 0, trackNum: 1, tier: 1 }] } : { totalCount: 25, data: [...all, all[4]] });
  const one = await newMaps({ known: [1], get }), two = await newMaps({ known: one.ids, get }), three = await newMaps({ known: two.ids, get });
  assert.deepEqual([one, two, three].map((d) => d.news.length), [20, 4, 0]);
  assert.deepEqual([...one.news, ...two.news].map((m) => m.id), all.slice(1).map((m) => m.id));
});

test("the sidebar: pinned at the top, hidden left out, and nothing that isn't a page", () => {
  const nav = cleanNav({ pinned: ["ksf-compare", "nope", "ksf-compare"], hidden: ["ksf-compare", "year", 5] });
  assert.deepEqual(nav, { pinned: ["ksf-compare"], hidden: ["year"] });
  assert.deepEqual(cleanNav(null), { pinned: [], hidden: [] });
  const s = sidebar(nav);
  assert.deepEqual(s.pinned.map(fullName), ["ksf compare"]);
  assert.ok(!s.own.some((p) => p.id === "year") && !s.ksf.some((p) => p.id === "ksf-compare") && s.momentum.some((p) => p.id === "compare"));
  assert.equal(new Set(PAGES.map((p) => p.id)).size, PAGES.length);
  assert.equal(needsMe("/surf?since"), true);
});

test("the folded sidebar: pinned, my own pages and the game's main two, and every page has an icon", () => {
  const ids = (...a) => rail(...a).map((part) => part.map((p) => p.id));
  const own = ["since", "following", "rivals", "challenge", "tonight", "day", "lists", "replays", "faster", "points", "hunter", "risk", "level", "tiers", "diary", "week", "year", "played", "milestones", "before", "notices"];
  assert.deepEqual(ids(null), [own, ["stats", "maps"]]);
  assert.deepEqual(ids({ pinned: ["ksf-mine", "tonight"], hidden: ["year", "ksf-maps"] }, "ksf"), [["ksf-mine", "tonight"], own.filter((x) => !["year", "tonight"].includes(x))]);
  for (const p of PAGES) assert.match(iconOf(p.id) || "", /^[Mm][\d\w .-]+$/, p.id);
});

test("pages in the search box, by the start of their words", () => {
  const ids = (t) => suggestPages(t).map((p) => p.id);
  assert.deepEqual(ids("riv"), ["rivals"]);
  assert.deepEqual(ids("ksf comp"), ["ksf-compare", "ksf-completion"]);
  assert.deepEqual(ids("finder"), ["finder"]);
  assert.deepEqual(ids("surf_surreal"), []);
  assert.deepEqual(ids("s"), []);
  assert.deepEqual(["Compare", "ksf  compare", "momentum compare", "servers", "settings", "surreal"].map((t) => pageNamed(t)?.id), ["compare", "ksf-compare", "compare", "ksf-servers", "settings", undefined]);
});
