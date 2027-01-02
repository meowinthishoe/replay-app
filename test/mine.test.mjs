import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { get } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backup, readBackup } from "../src/backup.js";
import { best, bests, split } from "../src/best.js";
import { History, named } from "../src/history.js";
import { Mine } from "../src/mine.js";
import { Overlay } from "../src/overlay.js";
import { pageFile } from "../src/pages.js";
import { Practice } from "../src/practice.js";
import { recap } from "../src/recap.js";
import { yearOf, yearsOf } from "../src/session.js";
import { Store } from "../src/store.js";
import { Study, usual } from "../src/study.js";

// a full run through stages (or checkpoints) that take this long each
let n = 0;
const run = (secs, { map = "surf_a", date = 1000, linear = false, ...more } = {}) => {
  let t = 0;
  const points = secs.map((s, i) => {
    const at = { stage: linear ? 1 : i + 1, cp: linear ? i + 1 : 1, label: linear ? (i ? `cp ${i}` : "start") : `stage ${i + 1}`, time: t };
    t += s;
    return at;
  });
  return { id: (++n).toString(16).padStart(16, "0"), map, date, points, time: Math.round(t * 1000) / 1000, mine: true, track: "main", style: 0, ...more };
};
const stage = (num, time, more) => ({ ...run([time], more), track: `s${num}`, points: [] });
const settings = (d = {}) => ({ get: (k) => d[k], set: (c) => Object.assign(d, c), d });
const library = (...runs) => ({
  runs: runs.sort((a, b) => b.date - a.date),
  find(id) {
    return this.runs.find((r) => r.id === id) || null;
  },
  before(r) {
    return this.runs.filter((x) => x.date < r.date && x.map === r.map && x.track === r.track).sort((a, b) => a.time - b.time)[0] || null;
  },
});

test("best possible time: my fastest go at each stage, whichever run it was in", () => {
  const a = run([10, 20, 30]), b = run([12, 18, 31]), b2 = best([a, b, stage(2, 17), run([9, 9], { date: 5 })]);
  // (the last one went through other parts: the map was changed since, and its pb isn't comparable)
  assert.equal(b2.pb.time, 18);
  const c = best([a, b, stage(2, 17)]);
  assert.deepEqual([c.pb.time, c.total, c.gap, c.runs, c.worst], [60, 58, 2, 2, 1]);
  assert.deepEqual(c.rows.map((r) => [r.label, r.secs, r.lost, r.id, r.alone]), [["stage 1", 10, 0, a.id, null], ["stage 2", 18, 2, b.id, 17], ["stage 3", 30, 0, a.id, null]]);
  assert.equal(best([]), null);
  assert.equal(best([stage(1, 5)]), null);
  assert.deepEqual(best([run([5, 5], { linear: true })]).rows.map((r) => r.label), ["to cp 1", "to the finish"]);
  // one run is nothing to add up, somebody else's isn't mine
  assert.deepEqual(bests([a, b, run([5, 5], { map: "surf_b" }), run([1, 1, 1], { mine: false })]).map((x) => [x.map, x.total]), [["surf_a", 58]]);
});

test("practice: done by a later full run that's faster there, not by an old one or a slower one", () => {
  const old = run([10, 20, 30], { date: 1000 }), now = run([11, 25, 28], { date: 2000 }), lib = library(old, now), s = settings();
  const told = [], p = new Practice({ settings: s, library: lib, done: (x) => told.push(x.done.secs), now: () => 3000 }), row = recap(now, { pb: old }).rows[1];
  assert.deepEqual(p.add(now, row, { wr: { hash: "a".repeat(40), time: 40, player: "bob" } }), { added: true });
  assert.deepEqual(p.add(now, row), { already: true });
  assert.equal(p.items[0].goal, 20); // my best there, not this run's
  assert.deepEqual([p.items[0].a, p.items[0].b, p.items[0].wr.label], [11, 36, "wr bob"]);
  assert.deepEqual(p.check(), []);
  lib.runs.unshift(run([10, 20.5, 30], { date: 4000 }), run([10, 19, 40], { date: 3500, map: "surf_b" }));
  assert.deepEqual(p.check(), []);
  assert.deepEqual([p.view()[0].tries, p.view()[0].closest, p.view()[0].there], [1, 20.5, true]);
  lib.runs.unshift(run([15, 19.5, 40], { date: 5000 }));
  assert.deepEqual(p.check().map((x) => x.done.secs), [19.5]);
  assert.deepEqual(p.check(), []);
  p.view();
  assert.deepEqual(told, [19.5]); // told about once
  // the same part again: a new goal
  assert.deepEqual(p.add(now, row), { added: true });
  assert.deepEqual(p.items.map((x) => [x.goal, x.done]), [[19.5, null]]);
  p.remove(p.items[0].id);
  assert.deepEqual(p.items, []);
  assert.ok(p.add({ ...now, track: "s1" }, row).error);
  assert.equal(split(now, "9/1"), null);
});

test("what's in the runs: each looked at once, the newest against the record, and asked again when that wasn't known", async () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-study-")), file = join(dir, "study.json"), asked = [];
  const runs = Array.from({ length: 23 }, (_, i) => run([10, 10], { map: i ? "surf_a" : "surf_new", date: 1000 + i }));
  const lib = library(...runs, run([5, 5], { mine: false, date: 9 }));
  let now = 1e6, offline = true;
  const make = () => new Study({
    file, library: lib, now: () => now, record: async (map) => {
      if (offline) throw new Error("offline");
      return map === "surf_a" ? "f".repeat(40) : null;
    },
    look: async ({ path, wr }) => (asked.push(wr), { moves: { sync: 90 }, mistakes: wr ? { climb: { n: 1, secs: 0.5, at: 3 } } : null }),
  });
  for (const r of lib.runs) r.path = r.id;
  const s = make();
  assert.equal(s.view().left, 23);
  await s.go();
  assert.deepEqual([asked.length, asked.filter(Boolean).length, s.view().left, s.view().looked], [23, 0, 0, 0]);
  offline = false;
  now += 11 * 60000;
  assert.equal(s.view().left, 20); // (the record is only for the last twenty)
  await s.go();
  assert.deepEqual([asked.length, s.view().left, s.view().looked], [43, 0, 20]);
  assert.deepEqual(s.view().habits.map((h) => [h.kind, h.runs, h.n, h.secs]), [["climb", 20, 20, 10]]);
  assert.equal(s.view().moves[0].date, 1000); // oldest first
  // the next start knows it all
  assert.equal(make().view().left, 0);
  rmSync(dir, { recursive: true, force: true });
});
test("a run that couldn't be looked at just now is looked at again later", async () => {
  const r = run([10, 10]), answers = [new Error("stopped"), { moves: { sync: 90 }, mistakes: null, again: true }, { moves: { sync: 90 }, mistakes: { hit: { n: 1, secs: 1, at: 1 } }, again: false }];
  let now = 1e6;
  const s = new Study({
    file: join(tmpdir(), "surf-none", "study.json"), library: library(r), now: () => now, record: async () => "f".repeat(40), look: async () => {
      const a = answers.shift();
      if (a instanceof Error) throw a;
      return a;
    },
  });
  for (const looked of [0, 0, 1]) {
    await s.go();
    assert.deepEqual([s.view().left, s.view().looked], [0, looked]);
    now += 11 * 60000;
  }
  assert.equal(s.view().left, 0);
});
test("mistakes: what's in most runs comes first, and what was only in one isn't a habit", () => {
  const a = run([1, 1]), b = run([1, 1]), hit = { n: 3, secs: 9, at: 1 }, climb = { n: 1, secs: 1, at: 2 };
  const u = usual([{ run: a, found: { hit, climb } }, { run: b, found: { climb: { ...climb, secs: 2 } } }]);
  assert.deepEqual([u.looked, u.habits.map((h) => [h.kind, h.runs, h.worst.id])], [2, [["climb", 2, b.id]]]);
});

test("a year: days, streaks, first finishes and what got faster, with the time from before it", () => {
  const at = (d, time, map = "surf_a", track = "main") => ({ map, track, time, date: new Date(`${d}T12:00`).getTime() });
  const runs = [at("2025-12-30", 60), at("2026-03-01", 50), at("2026-03-02", 40), at("2026-03-02", 45), at("2026-03-03", 9, "surf_b"), at("2026-05-01", 5, null), at("2027-01-01", 1)];
  const y = yearOf(runs, 2026, [{ map: "surf_k", date: new Date("2026-03-04T12:00").getTime() }]);
  assert.deepEqual([y.runs, y.maps, y.played, y.streak, y.bests, y.firsts, y.ksf, y.month], [5, 2, 5, 4, 2, 1, 1, 2]);
  assert.deepEqual([y.most, y.improved], [{ map: "surf_a", runs: 3 }, { map: "surf_a", from: 60, to: 40 }]);
  assert.deepEqual(y.days["2026-03-02"], { runs: 2, maps: ["surf_a"], bests: 1, pbs: 1 });
  assert.deepEqual(yearsOf(runs), [2027, 2026, 2025]);
  assert.equal(yearOf([], 2026).month, null);
  const k = yearOf([], 2026, ["2026-03-04", "2026-07-01", "2026-07-02"].map((d) => ({ map: "surf_k", date: new Date(`${d}T12:00`).getTime() })));
  assert.deepEqual([k.runs, k.ksf, k.played, k.streak, k.month], [0, 3, 3, 2, 6], "only ksf: the month with most pbs there");
});

test("my runs on momentum: all pages once, then only what's new, and what's kept when it doesn't answer", async () => {
  const dir = mkdtempSync(join(tmpdir(), "surf-history-")), store = new Store(join(dir, "s.db"));
  let all = Array.from({ length: 250 }, (_, i) => ({ id: 1000 - i, mapID: 7, trackType: 0, trackNum: 1, gamemode: i === 3 ? 2 : 1, style: 0, time: 50 + i, createdAt: "2026-01-01T00:00:00Z" })), asked = 0, down = false, now = 1e9;
  const fetch = async (url) => {
    asked++;
    if (down) throw new Error("offline");
    const skip = Number(new URL(url).searchParams.get("skip"));
    return Response.json({ totalCount: all.length, data: all.slice(skip, skip + 100) });
  };
  const make = () => new History({ me: 5, store, fetch, now: () => now });
  const h = make();
  assert.equal((await h.get()).length, 249); // (one isn't surf)
  assert.equal(asked, 3);
  await h.get();
  assert.equal(asked, 3);
  now += 6 * 60000;
  all = [{ ...all[0], id: 1001, time: 9 }, ...all];
  assert.equal((await make().get())[0][4], 9);
  assert.equal(asked, 4);
  now += 6 * 60000;
  down = true;
  assert.equal((await h.get()).length, 250);
  // some were taken away there: read again
  down = false;
  all = all.slice(0, 120);
  assert.equal((await h.get()).length, 119);
  store.close?.();
  rmSync(dir, { recursive: true, force: true });
});

test("my runs on momentum: with their maps' names, and not at all without the list of maps", () => {
  const runs = [[1, 7, 0, 1, 50, 9], [2, 8, 1, 2, 5, 8], [3, 7, 2, 1, 6, 7]];
  assert.deepEqual(named(runs, [{ id: 7, map: "surf_A" }]), [{ map: "surf_a", time: 50, date: 9, track: "main" }, { map: null, time: 5, date: 8, track: "s2" }, { map: "surf_a", time: 6, date: 7, track: "b1" }]);
  // (they'd have no map, and be there twice next to the ones in the folder)
  for (const none of [null, undefined, []]) assert.throws(() => named(runs, none), /list of maps/);
});

test("the diary: notes are kept, runs momentum knows too are there once", async () => {
  const a = run([10, 20], { date: 1e12 }), s = settings({ me: { id: 1, alias: "me" } }), theirs = [{ map: "surf_a", track: "main", time: 30, date: 1e12 + 2000 }, { map: "surf_a", track: "main", time: 33, date: 9e11 }, { map: "surf_z", track: "b1", time: 5, date: 8e11 }];
  const m = new Mine({ settings: s, library: library(a), practice: null, study: null, recapOf: null, history: async () => theirs, now: () => 2e12 });
  assert.deepEqual((await m.diary({ map: "SURF_A" })).runs.map((r) => [r.time, r.id]), [[30, a.id], [33, undefined]]);
  assert.deepEqual(await m.diary({ map: "surf_a", note: "turn late\non 3" }), { saved: true });
  assert.deepEqual(await m.diary({ map: "surf_a", note: null }), { map: "surf_a", note: "turn late\non 3" });
  assert.deepEqual((await m.diary()).maps.map((x) => [x.map, x.runs, x.best, x.note]), [["surf_a", 2, 30, "turn late\non 3"], ["surf_z", 1, null, ""]]);
  await m.diary({ map: "surf_a", note: "  " });
  assert.deepEqual(s.d.notes, {});
  assert.ok((await m.diary({ map: "../x" })).error);
  // offline: what's in the folder
  m.history = async () => Promise.reject(new Error("offline"));
  const d = await m.diary({ map: "surf_a" });
  assert.deepEqual([d.all, d.runs.length], [false, 1]);
});

test("the second screen: the last run and this session, and nothing of an old one", async () => {
  const now = 1.8e12, a = run([10, 20], { date: now - 7200000 }), b = run([9, 20], { date: now - 60000 });
  let recaps = 0;
  const m = new Mine({
    settings: settings({ tonight: { at: now - 1000, items: [{ map: "surf_q", done: false }] } }), library: library(a, b), practice: { items: [{ map: "surf_a", label: "stage 2", goal: 20, done: null }, { map: "surf_a", label: "stage 1", goal: 2, done: { at: 1 } }] }, study: null, now: () => now,
    recapOf: async (id) => (recaps++, { rows: [{ label: "stage 1", secs: 9, pb: -1, wr: 2 }], pb: { time: 30 }, isPb: true, isWr: false, vsPb: -1, vsWr: 4, worst: { i: 0, vs: "wr", lost: 2 }, id }),
  });
  const [s] = await Promise.all([m.screen(), m.screen()]);
  await m.screen();
  assert.equal(recaps, 1); // (asked for every few seconds)
  assert.deepEqual([s.last.time, s.last.isPb, s.last.vsWr, s.last.worst.label, s.session.runs, s.session.bestsN, s.tonight.length, s.practice.length], [29, true, 4, "stage 1", 2, 1, 1, 1]);
  m.now = () => now + 20 * 3600000;
  const later = await m.screen();
  assert.deepEqual([later.last, later.session], [null, null]);
});

test("the second screen shows a run without waiting for what it's compared with", async () => {
  const now = 1.8e12, a = run([9, 20], { date: now - 60000 }), d = { rows: [], pb: { time: 30 }, isPb: true, isWr: false, vsPb: -1, vsWr: 4, worst: null };
  let asks = 0, answer;
  const m = new Mine({ settings: settings({}), library: library(a), practice: { items: [] }, study: null, now: () => now, recapOf: () => (asks++, new Promise((r) => (answer = r))) });
  const soon = () => Promise.race([m.screen(), new Promise((r) => setTimeout(r, 4000, null).unref())]);
  const first = await soon();
  assert.deepEqual([first?.last.time, first?.last.vsWr, first?.session.runs], [29, null, 1]);
  // (still at it a while later: not asked a second time)
  m.now = () => now + 6 * 60000;
  await soon();
  assert.equal(asks, 1);
  answer(d);
  await new Promise((r) => setTimeout(r));
  const then = await soon();
  assert.deepEqual([then.last.vsWr, then.last.isPb, asks], [4, true, 1]);
});

test("the page for OBS: only on this computer's own address, only that page, read only", async () => {
  const o = new Overlay({ port: 0, page: (path) => pageFile(path.split("?")[0], { search: path.includes("?") ? path.slice(path.indexOf("?")) : "" }), data: async () => ({ hi: 1 }) });
  await o.set(true);
  const ask = (path, { host = `127.0.0.1:${o.port}`, method = "GET" } = {}) => new Promise((done, fail) => get({ host: "127.0.0.1", port: o.port, path, method, headers: { host } }, (res) => {
    let body = "";
    res.on("data", (d) => (body += d)).on("end", () => done({ status: res.statusCode, body }));
  }).on("error", fail));
  assert.match((await ask("/")).body, /screen-page\.js/);
  assert.deepEqual(JSON.parse((await ask("/__app/screen")).body), { hi: 1 });
  for (const f of ["/__app/screen.css", "/__app/screen-page.js", "/fonts/jetbrains-mono.css"]) assert.equal((await ask(f)).status, 200, f);
  // everything its scripts ask for by name, all the way down: one that's refused and nothing is drawn
  const seen = new Set(["/__app/screen-page.js"]);
  for (const f of seen) {
    const { status, body } = await ask(f);
    assert.equal(status, 200, f);
    for (const [, path] of body.matchAll(/(?:from|import) ?"([^"]+)"/g)) seen.add(new URL(path, `http://x${f}`).pathname);
  }
  assert.ok(seen.size > 3);
  for (const f of ["/surf", "/__app/diary", "/__app/following", "/../package.json", "/api/surf"]) assert.equal((await ask(f)).status, 404, f);
  assert.equal((await ask("/", { host: "evil.example" })).status, 403);
  assert.equal((await ask("/__app/screen", { method: "POST" })).status, 405);
  // another program has the port
  const two = new Overlay({ port: o.port, page: null, data: null });
  await two.set(true);
  assert.match(two.error, /another program/);
  await o.set(false);
  await assert.rejects(ask("/"));
});

test("the page for OBS: when what's on it can't be had it's told so, instead of waiting forever", async () => {
  const o = new Overlay({ port: 0, page: async () => null, data: async () => { throw new Error("no"); } });
  await o.set(true);
  assert.equal((await fetch(`${o.url}__app/screen`, { signal: AbortSignal.timeout(5000) })).status, 500);
  await o.set(false);
});

test("get faster: worked out once for a list of runs, and again when it's another one", async () => {
  const library = { runs: [run([10, 20]), run([12, 15])] };
  const m = new Mine({ library, practice: { view: () => [] }, study: { go: async () => {}, view: () => ({}) }, settings: settings(), recapOf: async () => null, history: async () => [] });
  const one = await m.faster();
  assert.deepEqual([one.bests.length, one.bests[0].total, one.runs], [1, 25, 2]);
  assert.equal((await m.faster()).bests, one.bests);
  library.runs = [...library.runs, run([9, 16])];
  assert.deepEqual([(await m.faster()).bests[0].total, (await m.faster()).runs], [24, 3]);
});

test("a backup: everything comes back, and what isn't right in the file is left out", () => {
  const p = { id: "surf_a 2/1", map: "surf_a", key: "2/1", label: "stage 2", goal: 20, run: "0".repeat(16), a: 1, b: 2, at: 5, wr: null, done: null };
  const d = {
    me: { id: 5, alias: "me", avatar: null, steam: null }, following: [{ id: 7, steam: null, name: "bob", avatar: null, seen: { momentum: 1, ksf: 2 } }], notes: { surf_a: { text: "hi", at: 1 } }, practice: [p],
    tonight: { at: 1, items: [{ map: "surf_a", game: "ksf", why: "x", done: false }] }, alerts: { runs: false }, serverTiers: [1, 2], serverMaps: ["surf_a"],
  };
  const text = backup(settings({ ...d, replaysFolder: "C:/secret" }), { "surf-goals": "{}", other: "x" }), back = readBackup(text);
  assert.deepEqual(back.settings, d);
  assert.deepEqual([back.page, back.left], [{ "surf-goals": "{}" }, []]);
  assert.ok(!text.includes("secret"));
  const bad = JSON.parse(text);
  Object.assign(bad.settings, { practice: [{ ...p, run: "../../x" }], notes: { "<img>": { text: "x", at: 1 } }, replaysFolder: "x", me: 5 });
  const r = readBackup(JSON.stringify(bad));
  assert.deepEqual(r.left.sort(), ["me", "notes", "practice"]);
  assert.equal(r.settings.replaysFolder, undefined);
  assert.throws(() => readBackup("{}"), /isn't a backup/);
  assert.throws(() => readBackup("nope"), /isn't a backup/);
  assert.throws(() => readBackup(JSON.stringify({ ...bad, version: 2 })), /newer/);
});

test("the app's own pages all have their files", async () => {
  const { OWN_PAGES } = await import("../src/links.js");
  for (const name of OWN_PAGES) {
    const { body } = await pageFile("/surf", { search: `?${name}` }), html = String(body);
    for (const [, src] of html.matchAll(/(?:src|href)="(\/__app\/[^"]+)"/g)) {
      const file = await pageFile(src);
      assert.ok(file, `${name}: ${src}`);
      for (const [, from] of String(file.body).matchAll(/from "(\/[^"]+)"/g)) assert.ok(await pageFile(from), `${src}: ${from}`);
    }
  }
});

test("the page for obs: turned off while it's still being turned on, nothing hangs and it's off", async () => {
  const o = new Overlay({ port: 0, page: null, data: null }), late = new Promise((r) => setTimeout(r, 2000, "hangs").unref());
  const both = Promise.all([o.set(true), o.set(false)]).then(() => "done");
  const wait = setTimeout(() => {}, 3000); // (keeps the test going)
  assert.equal(await Promise.race([both, late]), "done");
  clearTimeout(wait);
  assert.deepEqual([o.server, o.error], [null, null]);
});
