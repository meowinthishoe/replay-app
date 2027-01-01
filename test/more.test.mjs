import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Alerts } from "../src/alerts.js";
import { PAGE_KEYS, Weekly, backup, readBackup } from "../src/backup.js";
import { csv, stamp } from "../src/csv.js";
import { ZONES, cleanRules, dayKey, daysBefore, isZone, mapOfDay, nextDay, randomMap } from "../src/day.js";
import { Following } from "../src/following.js";
import { byMap, monday, over, pieces, sum } from "../src/hours.js";
import { needsMe } from "../src/links.js";
import { Mine } from "../src/mine.js";
import { Notices, kindOf } from "../src/notices.js";
import { LOOK, cleanLook } from "../src/obs.js";
import { pageFile } from "../src/pages.js";
import { gameOpen, isQuiet, numberOf } from "../src/quiet.js";
import { dayOf, streakOf, yearOf } from "../src/session.js";
import { clean, progress } from "../src/target.js";
import { nextTier, tiers } from "../src/tiers.js";
import { warmUp } from "../src/warmup.js";

const DAY = 86400000, MAPS = Array.from({ length: 300 }, (_, i) => ({ map: `surf_${i}`, tier: (i % 6) + 1, ranked: true, added: 0, done: i % 2 === 0 }));

test("map of the day: the same for everybody, another one tomorrow, and a new map doesn't change the others", () => {
  const T = Date.parse("2026-12-25T13:00:00Z"), day = dayKey(T);
  assert.deepEqual([day, dayKey(T + DAY), nextDay(T)], ["2026-12-25", "2026-12-26", Date.parse("2026-12-26")]);
  assert.deepEqual(daysBefore(day, 2), ["2026-12-24", "2026-12-23"]);
  assert.equal(mapOfDay(MAPS, day).map, mapOfDay([...MAPS].reverse(), day).map);
  const days = Array.from({ length: 400 }, (_, i) => dayKey(T + i * DAY)), picked = days.map((d) => mapOfDay(MAPS, d).map);
  // (400 days out of 300 maps: about 220 different ones when it's fair)
  assert.ok(new Set(picked).size > 190, String(new Set(picked).size));
  const more = days.filter((d, i) => mapOfDay([...MAPS, { map: "surf_new", tier: 1, ranked: true, added: 0 }], d).map !== picked[i]);
  assert.ok(more.length < 10, String(more.length));
  // (not ranked, or only there since today)
  assert.equal(mapOfDay([{ map: "a", ranked: false }, { map: "b", ranked: true, added: T }], day), null);
  assert.equal(mapOfDay(null, day), null);
});

test("map of the day: a day starts at midnight in the time zone that's picked, also when the clocks change", () => {
  const at = Date.parse("2026-12-26T04:59:00Z"), ny = "America/New_York";
  assert.deepEqual([dayKey(at), dayKey(at, ny), dayKey(at + 60000, ny)], ["2026-12-26", "2026-12-25", "2026-12-26"]);
  assert.equal(nextDay(at, ny), Date.parse("2026-12-26T05:00:00Z"));
  // (25 and 23 hours long)
  assert.equal(nextDay(Date.parse("2026-11-01T04:00:00Z"), ny), Date.parse("2026-11-02T05:00:00Z"));
  assert.equal(nextDay(Date.parse("2026-03-08T05:00:00Z"), ny), Date.parse("2026-03-09T04:00:00Z"));
  for (const [zone] of ZONES) assert.match(dayKey(at, zone), /^2026-12-2[56]$/, zone);
  assert.deepEqual([isZone("UTC"), isZone("here"), isZone("Mars/Base"), isZone(undefined)], [true, true, false, false]);
  // a map added when the date has started somewhere already doesn't change it
  assert.equal(mapOfDay([{ map: "b", ranked: true, added: Date.parse("2026-12-24T12:00:00Z") }], "2026-12-25"), null);
});

test("map of the day: the tiers and the maps picked on the site", () => {
  const rules = cleanRules({ tiers: [{ from: "2027-06-01", tiers: [6] }, { from: "2026-12-30", tiers: [1, 2] }, null], picks: { "2026-12-31": "Surf_7", "2027-01-02": "surf_gone", "2027-01-03": 5 } });
  const on = (day) => mapOfDay(MAPS, day, rules);
  // (the same ones as the site's dashboard shows: musicsite, scripts/surf-check-map-of-day.mjs)
  assert.deepEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"].map((d) => on(d).map), ["surf_155", "surf_247", "surf_7", "surf_121", "surf_259"]);
  // the days before a change keep their map, and nothing picked is any tier
  assert.equal(on("2026-12-29"), mapOfDay(MAPS, "2026-12-29"));
  for (let i = 0; i < 100; i++) assert.ok(on(dayKey(Date.parse("2027-01-03") + i * DAY)).tier <= 2);
  assert.equal(on("2027-06-01").tier, 6);
  // no map of those tiers: any of them, instead of none
  assert.ok(mapOfDay(MAPS, "2027-01-01", { tiers: [{ from: "2026-12-30", tiers: [9] }] }));
  for (const odd of [null, {}, { tiers: "x", picks: null }, []]) assert.equal(mapOfDay(MAPS, "2026-12-29", cleanRules(odd)), mapOfDay(MAPS, "2026-12-29"));
});

test("a random map: by tier, finished or not, from a list, and not the same twice", () => {
  assert.equal(randomMap(MAPS, { tier: 2 }).of, 50);
  assert.equal(randomMap(MAPS, { tier: 2, which: "done" }).map, null);
  assert.equal(randomMap(MAPS, { which: "new" }).map.done, false);
  assert.equal(randomMap([{ map: "a", tier: 1 }], { which: "new" }).map.map, "a", "momentum's list only says it of the finished ones");
  assert.equal(randomMap(MAPS, { only: new Set(["surf_7"]), last: "surf_7" }).map.map, "surf_7");
  for (let i = 0; i < 20; i++) assert.equal(randomMap(MAPS, { only: new Set(["surf_7", "surf_9"]), last: "surf_7" }).map.map, "surf_9");
});

test("time played: a stage in a full run doesn't count twice, by week and by map", () => {
  const T = new Date(2026, 11, 23, 20).getTime(), r = (map, time, at) => ({ map, time, date: T + at * 1000 });
  const list = pieces([r("surf_a", 100, 100), r("surf_a", 40, 40), r("surf_a", 60, 100), r("surf_b", 50, 300), r("surf_b", 50, 320), { map: "x", time: 0, date: T }]);
  assert.equal(sum(list), 170000);
  assert.deepEqual(byMap(list).map((m) => [m.map, m.ms]), [["surf_a", 100000], ["surf_b", 70000]]);
  const w = over(pieces([r("surf_a", 100, 0), { map: "surf_a", time: 60, date: T - 7 * DAY }]), "week", 3, T);
  assert.deepEqual(w.map((x) => [x.ms, x.days]), [[0, 0], [60000, 1], [100000, 1]]);
  assert.equal(new Date(monday(T)).getDay(), 1);
  assert.deepEqual(over([], "month", 2, T).map((x) => new Date(x.from).getMonth()), [10, 11]);
});

test("days in a row: today can still come, a day without anything ends it", () => {
  const now = new Date(2026, 0, 2, 12).getTime(), days = (...back) => new Set(back.map((n) => dayOf(new Date(2026, 0, 2 - n))));
  assert.deepEqual(streakOf(days(0, 1, 2), now), { n: 3, today: true });
  assert.deepEqual(streakOf(days(1, 2, 4), now), { n: 2, today: false });
  assert.deepEqual(streakOf(days(2, 3), now), { n: 0, today: false });
});

test("my year: how many pbs a day had, first times and ksf's too", () => {
  const at = (d) => new Date(2026, 4, d, 12).getTime(), r = (time, d, map = "surf_a") => ({ map, time, track: "main", date: at(d) });
  const y = yearOf([r(50, 1), r(45, 2), r(47, 2), r(30, 2, "surf_b")], 2026, [{ map: "surf_c", date: at(2) }]);
  assert.deepEqual([y.days["2026-05-01"].pbs, y.days["2026-05-02"].pbs, y.days["2026-05-02"].bests], [1, 3, 1]);
});

test("tier planner: what's left, the easiest first", () => {
  const t = tiers([{ map: "a", tier: 1, done: true }, { map: "b", tier: 2, done: false, finishers: 5 }, { map: "c", tier: 2, done: false, finishers: 50 }, { map: "d", tier: 2, done: true }, { map: "e", tier: null }, { map: "f", tier: 3, rating: 3.8, finishers: 9 }, { map: "g", tier: 3, rating: 3.1, finishers: 1 }]);
  assert.deepEqual(t.map((x) => [x.tier, x.done, x.total, x.left.map((m) => m.map).join("")]), [[1, 1, 1, ""], [2, 1, 3, "cb"], [3, 0, 2, "gf"]]);
  assert.equal(nextTier(t), 2);
  // (one nobody rated on ksf isn't the easiest)
  assert.equal(tiers([{ map: "a", tier: 1, rating: null, finishers: 9 }, { map: "b", tier: 1, rating: 1.9 }, { map: "c", tier: 1, rating: 1.2 }])[0].left.map((m) => m.map).join(""), "cba");
  assert.equal(nextTier([]), null);
});

test("a target for the week: from monday, and null when it can't be told", () => {
  const now = new Date(2026, 11, 23, 20).getTime(), r = (map, time, days) => ({ map, time, track: "main", date: now - days * DAY });
  const d = { runs: [r("surf_a", 50, 9), r("surf_a", 45, 1), r("surf_b", 30, 1), r("surf_b", 31, 0)], ksf: [{ map: "surf_c", date: now - 3600000 }], points: { momentum: { total: 1500, history: [["2026-12-19", 1200], ["2026-12-22", 1400]] } } };
  assert.deepEqual(progress({ kind: "pbs", n: 4 }, d, now), { have: 3, share: 0.75, left: 1, days: 4 });
  assert.equal(progress({ kind: "runs", n: 2 }, d, now).share, 1);
  assert.equal(progress({ kind: "momentum", n: 600 }, d, now).have, 300);
  assert.equal(progress({ kind: "ksf", n: 600 }, d, now), null);
  assert.deepEqual([clean({ kind: "x", n: 1 }), clean({ kind: "pbs", n: 0 }), clean({ kind: "pbs", n: 5, more: 1 })], [null, null, { kind: "pbs", n: 5 }]);
});

test("a warm-up: maps I know, then the practice list, and another one the next time", () => {
  const runs = ["surf_a", "surf_b", "surf_c", "surf_d"].flatMap((map, i) => Array.from({ length: 3 }, (_, k) => ({ map, track: "main", time: 40 + i + k }))), long = Array.from({ length: 5 }, () => ({ map: "surf_long", track: "main", time: 400 }));
  const practice = [1, 2, 3, 4].map((n) => ({ map: "surf_p", label: `stage ${n}`, goal: 10, done: n === 1 ? {} : null }));
  const w = warmUp([...runs, ...long, { map: "surf_once", track: "main", time: 20 }], practice);
  assert.deepEqual([w.maps.map((m) => m.map), w.stages.map((x) => x.label)], [["surf_a", "surf_b"], ["stage 2", "stage 3", "stage 4"]]);
  assert.deepEqual(warmUp(runs, practice, 1).maps.map((m) => m.map), ["surf_c", "surf_d"]);
  assert.equal(warmUp(runs, []).maps.length, 3);
  assert.deepEqual(warmUp([], []), { maps: [], stages: [], secs: 0 });
});

test("a spreadsheet: commas and quotes, and nothing in it is a formula", () => {
  assert.equal(csv(["a", "b"], [["x,y", 'say "hi"'], ["=1+1", null], [-1.5, true]]), 'a,b\r\n"x,y","say ""hi"""\r\n\'=1+1,\r\n-1.5,true\r\n');
  assert.equal(stamp(new Date(2026, 0, 2, 3, 4, 5).getTime()), "2026-01-02 03:04:05");
});

test("quiet hours: over midnight too", () => {
  const at = (h, m = 0) => new Date(2026, 0, 1, h, m), night = { on: true, from: "23:00", to: "08:00" };
  assert.deepEqual([at(22, 59), at(23), at(3), at(7, 59), at(8)].map((d) => isQuiet(night, d)), [false, true, true, true, false]);
  assert.deepEqual([at(12), at(14)].map((d) => isQuiet({ on: true, from: "12:00", to: "14:00" }, d)), [true, false]);
  assert.equal(isQuiet({ ...night, on: false }, at(3)), false);
  assert.equal(isQuiet({ on: true, from: "soon", to: "08:00" }, at(3)), false);
});

test("is a game open: what Steam says it runs, by the number it has for the folder the game is in", async () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-steam-")), game = join(dir, "steamapps/common/Momentum Mod Playtest/momentum");
  mkdirSync(game, { recursive: true });
  writeFileSync(join(dir, "steamapps/appmanifest_12.acf"), '"AppState" { "appid" "12" "installdir" "Other" }');
  writeFileSync(join(dir, "steamapps/appmanifest_345.acf"), '"AppState" { "appid" "345" "installdir"\t\t"Momentum Mod Playtest" }');
  assert.equal(await numberOf(game), "345");
  const says = (hex) => gameOpen({ game, platform: "win32", env: {}, run: async () => `    RunningAppID    REG_DWORD    0x${hex}` });
  assert.deepEqual([await says("159"), await says("f0"), await says("0"), await says("c")], [true, true, false, false]);
  assert.equal(await gameOpen({ game, platform: "win32", env: {}, run: async () => Promise.reject(new Error("no")) }), null);
  assert.equal(await gameOpen({ game, platform: "darwin" }), null);
  rmSync(dir, { recursive: true, force: true });
});

test("notifications are kept, new until they've been looked at", () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-notices-")), file = join(dir, "n.json");
  let now = 1000;
  const n = new Notices({ file, now: () => now });
  n.add({ title: "one", body: "x", open: "/surf?rivals" });
  now = 2000;
  n.add({ title: "two", open: "https://evil.example", quiet: true });
  assert.equal(n.unseen, 2);
  assert.deepEqual(n.view().list.map((x) => [x.title, x.open, x.quiet, x.isNew]), [["two", null, true, true], ["one", "/surf?rivals", false, true]]);
  assert.deepEqual(new Notices({ file, now: () => now }).view().list.map((x) => x.isNew), [false, false]);
  // (what surfport's leads to is a page of the app's too)
  for (const open of ["/port", "/port?map=surf_a", "/portal"]) n.add({ title: "x", open });
  assert.deepEqual(n.list.slice(0, 3).map((x) => x.open), [null, "/port?map=surf_a", "/port"]);
  for (let i = 0; i < 250; i++) n.add({ title: String(i) });
  assert.equal(n.list.length, 200);
  assert.deepEqual(n.view({ clear: true }), { list: [], keeps: 200 });
  rmSync(dir, { recursive: true, force: true });
});

test("notifications: as many are kept as was picked, and each has its kind", () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-notices-")), file = join(dir, "n.json");
  let keeps = 1000, now = 0;
  const n = new Notices({ file, now: () => ++now, most: () => keeps });
  for (let i = 0; i < 1100; i++) n.add({ kind: "maps", title: String(i) });
  assert.deepEqual([n.view().list.length, n.view().keeps, new Notices({ file, most: () => keeps }).view().list.length], [1000, 1000, 1000]);
  // fewer: the others are gone once another one comes, not before
  keeps = 50;
  assert.equal(n.view().list.length, 50);
  keeps = 500;
  assert.equal(n.view().list.length, 500);
  keeps = 50;
  n.add({ title: "x" });
  keeps = 1000;
  assert.equal(n.view().list.length, 50);
  keeps = 7; // (not one there is)
  assert.equal(n.view().keeps, 200);
  assert.deepEqual(n.view().list.slice(0, 2).map((x) => x.kind), ["other", "maps"]);
  // the ones from before they had one
  for (const [title, open, kind, body] of [
    ["bob beat your time on surf_a", "/surf?following", "beat"], ["bob: new pb on surf_a", "/surf?following", "people", "50.000 · #3 · ksf\n1 s behind you"], ["5 new pbs", "/surf?following", "people", "by bob"], ["5 new pbs", "/surf?following", "beat", "by bob\n2 of them beat your time"],
    ["bob is on ksf", "/surf?following", "friends"], ["4 players you follow are on ksf", "/surf?following", "friends"], ["surf_a is on ksf EU", "/surf?ksf-map=surf_a", "servers"], ["5 maps you haven't finished are on ksf's servers", "/surf/ksf-maps", "servers"],
    ["new map: surf_a", "/surf/map/surf_a", "maps"], ["4 new maps on momentum mod", "/surf/maps", "maps"], ["new record on surf_a", "/surf/map/surf_a", "records"], ["4 new records on maps you watch", "/surf?map-lists", "records"],
    ["your record on surf_a was beaten", "/surf/map/surf_a", "places"], ["you're out of the top 10 on surf_a", "/surf?ksf", "places"], ["you lost 4 top places", "/surf", "places"], ["goal done!", "/surf", "goals"],
    ["surf_a · 50.000 · new pb", "/surf?my-replays&recap=1", "pbs"], ["surf_a · 50.000 · the wr!", "/surf?my-replays&recap=1", "pbs"], ["surf_a · 51.000", "/surf?my-replays&recap=1", "runs"], ["practiced: surf_a, stage 2", "/surf?faster", "runs"],
    ["there's a newer surf_a", "/port", "ports"], ["3 days in a row so far", "/surf?tonight", "streak"], ["hello", null, "other"],
  ]) assert.equal(kindOf({ title, body, open }), kind, title);
  rmSync(dir, { recursive: true, force: true });
});

test("a backup by itself: one a week, the last five, and only when it can be made", async () => {
  const dir = join(mkdtempSync(join(tmpdir(), "surf-weekly-")), "backups"), start = new Date(2026, 0, 1, 12).getTime();
  let now = start, text = null;
  const w = new Weekly({ dir, make: async () => text, now: () => now });
  assert.equal(await w.check(), null);
  text = "{}";
  assert.match(await w.check(), /surf backup 2026-01-01\.json$/);
  now += 6 * DAY;
  assert.equal(await w.check(), null);
  for (let i = 1; i < 8; i++) (now = start + i * 7 * DAY), assert.ok(await w.check());
  assert.deepEqual((await w.list()).length, 5);
  assert.equal((await w.list())[0], "surf backup 2026-02-19.json");
  // (the clock was a year ahead once: that one doesn't stop the ones from now on)
  writeFileSync(join(dir, "surf backup 2027-01-01.json"), "{}");
  now += 7 * DAY;
  assert.ok(await w.check());
  // (nor does it make for one every hour)
  now += DAY;
  assert.equal(await w.check(), null);
  rmSync(dir, { recursive: true, force: true });
});

test("the reminder about days in a row: at its time, once a day, and only when there's something to lose", async () => {
  let now = new Date(2026, 0, 2, 19).getTime(), days = new Set(["2026-01-01", "2025-12-31"]);
  const d = { streak: { on: true, at: "20:00" }, told: {} }, said = [];
  const a = new Alerts({ settings: { get: (k) => d[k], set: (x) => Object.assign(d, x) }, now: () => now, tell: (x) => said.push(x), playedDays: async () => days });
  await a.streak();
  assert.equal(said.length, 0);
  now += 90 * 60000;
  const had = days;
  days = null; // (it can't be told right now: asked again)
  await a.streak();
  days = had;
  await a.streak();
  await a.streak();
  assert.deepEqual(said.map((s) => s.title), ["2 days in a row so far"]);
  now += DAY;
  days = new Set([...days, "2026-01-02", "2026-01-03"]);
  await a.streak();
  now += DAY;
  days = new Set(["2026-01-03"]);
  await a.streak();
  d.streak.on = false;
  now += DAY;
  await a.streak();
  assert.equal(said.length, 1);
});

test("the reminder about days in a row: a time just before midnight isn't missed", async () => {
  // (looked at every five minutes: at 23:57, and then it's tomorrow)
  for (const first of [0, 2, 4]) {
    let now = new Date(2026, 0, 2, 23, 40 + first).getTime();
    const d = { streak: { on: true, at: "23:59" }, told: {} }, said = [];
    const a = new Alerts({ settings: { get: (k) => d[k], set: (x) => Object.assign(d, x) }, now: () => now, tell: (x) => said.push(new Date(now).getDate()), playedDays: async () => new Set(["2026-01-01", "2025-12-31"]) });
    for (let i = 0; i < 8; i++, now += 5 * 60000) await a.streak();
    assert.deepEqual(said, [2]);
  }
});

test("how it looks in OBS: always a whole look", () => {
  assert.deepEqual(cleanLook(null), LOOK);
  assert.deepEqual(cleanLook({ hide: ["run", "x"], size: 900, accent: "#FF0000", text: "red; }", solid: "50" }), { ...LOOK, hide: ["run"], size: 200, accent: "#ff0000" });
});

test("stars and tags on a map, and they're in the backup", async () => {
  const d = {}, settings = { get: (k) => d[k], set: (x) => Object.assign(d, x) }, m = new Mine({ settings, library: { runs: [] }, practice: { items: [] }, history: async () => [] });
  assert.deepEqual(await m.diary({ map: "Surf_A", stars: 4 }), { stars: 4, tags: [] });
  assert.deepEqual(await m.diary({ map: "surf_a", tags: [" Fun ", "fun", "with   friends", ""] }), { stars: 4, tags: ["fun", "with friends"] });
  assert.deepEqual((await m.diary({})).maps.map((x) => [x.map, x.stars, x.tags.length]), [["surf_a", 4, 2]]);
  Object.assign(d, { quiet: { on: true, from: "23:00", to: "08:00", game: false }, streak: { on: true, at: "20:00" }, obs: cleanLook({ size: 120 }), keepNotices: 500, dayZone: "Europe/Berlin" });
  const back = readBackup(backup(settings));
  assert.deepEqual([back.settings, back.left], [d, []]);
  assert.deepEqual(readBackup(JSON.stringify({ type: "surf-backup", version: 1, settings: { quiet: { on: true, from: "x", to: "08:00", game: false }, tags: { surf_a: { stars: 9, tags: [] } }, obs: { size: 1 } } })).left.sort(), ["obs", "quiet", "tags"]);
  assert.deepEqual(readBackup(JSON.stringify({ type: "surf-backup", version: 1, settings: { keepNotices: 3, dayZone: "Mars", notes: 5, alerts: "" } })).left.sort(), ["alerts", "dayZone", "keepNotices", "notes"]);
  await m.diary({ map: "surf_a", stars: 0, tags: [] });
  assert.deepEqual(d.tags, {});
});

test("me and who I follow on a map, on both games", async () => {
  const d = { me: { id: 1, steam: "76561197960265733", alias: "me" }, following: [{ id: 2, steam: "76561197960265735", name: "bob", seen: {} }, { id: 3, steam: null, name: "eve", seen: {} }, { id: null, steam: "76561197960265737", name: "zed", seen: {} }] };
  const f = new Following({ settings: { get: (k) => d[k], set: () => {} }, ask: async (path) => (path.endsWith("33") ? { maps: { list: [{ map: "surf_mesa_fixed", time: "1:00.500", label: "g2", date: 5 }] } } : path.endsWith("35") ? { maps: { list: [{ map: "surf_mesa_fixed", time: "59.000", label: "rank 7", date: 5 }] } } : { error: "down" }) });
  const m = await f.board("surf_mesa", "momentum", async (ids) => (assert.deepEqual(ids, [1, 2, 3]), [{ user: 1, time: 50, rank: 9 }, { user: 3, time: 49, rank: 4 }]));
  assert.deepEqual([m.rows.map((r) => [r.name, r.me, r.rank]), m.without, m.failed], [[["eve", false, 4], ["me", true, 9]], ["bob"], 0]);
  const k = await f.board("surf_mesa", "ksf");
  assert.deepEqual([k.rows.map((r) => [r.name, r.time, r.rank]), k.failed], [[["bob", 59, 7], ["me", 60.5, null]], 1]);
  assert.equal((await f.board("surf_x", "momentum", async () => null)).missing, true);
  // (somebody I followed is who the app is for now: there once)
  d.me = { id: 2, steam: "76561197960265735", alias: "bob" };
  assert.deepEqual((await f.board("surf_mesa", "ksf")).rows.map((r) => [r.name, r.me]), [["bob", true]]);
});

test("the new pages: their files are there, and which ones need to know who I am", async () => {
  for (const [k, me] of [["map-of-the-day", false], ["tier-planner", true], ["time-played", true], ["notifications", false], ["milestones", true], ["bonus-hunter", true], ["challenge", true], ["before-1.0", false]]) {
    const { body } = await pageFile("/surf", { search: `?${k}` }), script = /src="(\/__app\/[\w-]+\.js)"/.exec(body.slice(body.indexOf("jetbrains")))?.[1];
    assert.ok(await pageFile(script), script);
    assert.equal(needsMe(`/surf?${k}`), me, k);
  }
  // (everything a page of the app's asks for by name is handed out)
  for (const f of readdirSync(new URL("../src/", import.meta.url)).filter((f) => f.endsWith("-page.js"))) for (const [, path] of readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").matchAll(/from "(\/[^"]+)"/g)) assert.ok(await pageFile(path), `${f}: ${path}`);
  // (and what those need in turn)
  const seen = new Set(), all = async (path, from) => {
    if (seen.has(path)) return;
    seen.add(path);
    const file = await pageFile(path);
    assert.ok(file, `${from}: ${path}`);
    for (const [, next] of String(file.body).matchAll(/^(?:import|export)\b[^;]*?from "([./][^"]+)"/gm)) await all(new URL(next, `https://x${path}`).pathname, path);
  };
  for (const f of readdirSync(new URL("../src/", import.meta.url)).filter((f) => f.endsWith("-page.js"))) await all(`/__app/${f}`, "a page");
});
test("what the pages remember is in the backup", () => {
  const src = new URL("../src/", import.meta.url), seen = [];
  for (const file of readdirSync(src).filter((f) => f.endsWith("-page.js"))) {
    const code = readFileSync(new URL(file, src), "utf8");
    for (const [, name] of code.matchAll(/localStorage\.setItem\((\w+)/g)) seen.push(new RegExp(`\\b${name} = "([^"]+)"`).exec(code)[1]);
  }
  assert.ok(seen.length > 8);
  // (who's followed is in the settings: the site's own list is only a copy of it)
  assert.deepEqual(seen.filter((k) => k !== "surf-following" && !PAGE_KEYS.includes(k)), []);
});
