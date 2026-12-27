import { test } from "node:test";
import { withDays } from "../src/day-gain.js";
import assert from "node:assert/strict";
import { WHO, answerKey, answers, isBase, isMine, withSitePoints, namedFor } from "../src/answers.js";
import { Store } from "../src/store.js";

const q = (s) => new URLSearchParams(s);
const good = (data, cache = "public, s-maxage=60, stale-while-revalidate=600") => ({ status: 200, headers: { "cache-control": cache }, body: Buffer.from(JSON.stringify(data)) });
const body = (a) => JSON.parse(a.body);
const rig = ({ local, site, ...more }) => {
  const seen = { local: [], site: [] };
  let now = 1e12;
  const store = new Store(":memory:", { now: () => now });
  const a = answers({
    store, me: 7, now: () => now, wait: () => new Promise(() => {}), ...more,
    local: async (p) => (seen.local.push(p), local(p)), site: async (p) => (seen.site.push(p), site(p)),
  });
  return { a, seen, store, later: (s) => (now += s * 1000) };
};
const down = () => { throw new Error("net::ERR_INTERNET_DISCONNECTED"); };

test("which questions are about me", () => {
  for (const s of ["", "all=1", "step=1&t=5", "share=surf_x", "share=surf_x&track=s2", "share=surf_x&track=main&cmp=pb", "compare=bob", "recommend=", "completion=", "ksf-parses=", "ksf-records=", "ksf-zones=", "ksf=bob&vs=1", "maps=1", "mappage=surf_x", "goals=surf_x", "closecalls=1", "runs=5", "ksf-maps=all"]) assert.equal(isMine(q(s)), true, s);
  for (const s of ["share=surf_x&track=wr", "share=surf_x&track=s2_wr", "share=surf_x&user=5", "share=surf_x&track=main&cmp=g1", "compare=bob&solo=1", "compare=bob&with=al", "recommend=bob", "completion=bob", "ksf=bob", "ksf-board=surf_x", "board=surf_x", "boards=1", "mappage=surf_x&player=5", "goals=surf_x&user=5", "runs=5&user=6", "run=abc", "ksf-maps=1", "groups=surf_x"]) assert.equal(isMine(q(s)), false, s);
  assert.equal(isBase(q("groups=surf_x")), false);
  assert.equal(isBase(q("t=1&all=1")), true);
  assert.equal(isBase(q("ksf=bob")), false);
});

test("the same question has one key", () => {
  assert.equal(answerKey(q("share=a&track=wr&t=99")), answerKey(q("track=wr&share=a")));
  assert.notEqual(answerKey(q("share=a&track=wr")), answerKey(q("share=a&track=s1")));
});

test("answers are kept while fresh, then shown while a new one is worked out", async () => {
  let n = 0;
  const { a, seen, later } = rig({ local: () => good({ n: ++n }), site: down });
  assert.equal(body(await a.get(q("boards=1"))).n, 1);
  later(59);
  assert.equal(body(await a.get(q("boards=1"))).n, 1);
  assert.equal(seen.local.length, 1);
  later(2);
  const old = await a.get(q("boards=1"));
  assert.equal(body(old).n, 1);
  assert.equal(old.headers.age, "61");
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(body(await a.get(q("boards=1"))).n, 2);
  assert.equal(seen.site.length, 0);
});

test("reload asks again even while an answer is fresh", async () => {
  let n = 0;
  const { a, later } = rig({ local: () => good({ n: ++n }), site: down });
  await a.get(q("boards=1"));
  later(1);
  a.renewAll();
  assert.equal(body(await a.get(q("boards=1"))).n, 2);
  assert.equal(body(await a.get(q("boards=1"))).n, 2);
});

test("again: a new answer even while the last one is fresh, waited for, and kept in its place", async () => {
  let n = 0;
  const { a, seen } = rig({ local: () => good({ n: ++n }), site: down });
  await a.get(q("recommend=bob"));
  assert.equal(body(await a.get(q("recommend=bob&again=1"))).n, 2);
  assert.equal(body(await a.get(q("recommend=bob"))).n, 2);
  assert.deepEqual(seen.local, ["/api/surf?recommend=bob", "/api/surf?recommend=bob"]);
});

test("the last look at an answer: at the site's too, and not at one that failed", async () => {
  const check = async (asked, d) => ({ ...d, looked: asked.get("recommend") });
  const { a } = rig({ local: down, site: () => good({ n: 1 }), check });
  assert.deepEqual(body(await a.get(q("recommend=bob"))), { n: 1, looked: "bob" });
  assert.equal("looked" in body(await rig({ local: down, site: down, check }).a.get(q("recommend=bob"))), false);
});

test("reload counts after the process was let go in between", async () => {
  let n = 0;
  const { a, store, later } = rig({ local: () => good({ n: ++n }), site: down });
  await a.get(q("boards=1"));
  later(1);
  a.renewAll();
  const again = answers({ store, me: 7, now: store.now, local: async () => good({ n: ++n }), site: down });
  assert.equal(body(await again.get(q("boards=1"))).n, 2);
});

test("the site is asked when this computer can't work it out, and the last answer shown when neither can", async () => {
  let up = true;
  const { a, seen, later } = rig({ local: () => good({ error: "Momentum isn't answering" }), site: () => (up ? good({ from: "site" }) : down()) });
  assert.equal(body(await a.get(q("board=surf_x"))).from, "site");
  up = false;
  later(1e5);
  const saved = await a.get(q("board=surf_x"));
  assert.equal(body(saved).from, "site");
  assert.ok(saved.headers["x-surf-saved"]);
  // never answered before: this computer's own error, not the site's
  assert.match(body(await a.get(q("board=surf_y"))).error, /Momentum/);
  assert.equal(seen.site.length, 3);
});

test("someone else's app never gets the site owner's stats", async () => {
  const { a, seen } = rig({ local: () => good({ error: "down" }), site: () => good({ mine: "the owner's" }), standIn: down, owner: false });
  for (const s of ["", "maps=1", "share=surf_x", "closecalls=1"]) assert.equal(body(await a.get(q(s))).error, "down", s);
  assert.equal(seen.site.length, 0);
});

test("the owner's page: the site's answer until the ranks are in, then this computer's with the site's points", async () => {
  let pending = 3;
  const points = (total, v) => ({ total, v, history: [["2026-01-01", v], ["2026-01-02", total]] });
  let release;
  const { a, store, later } = rig({
    owner: true,
    wait: () => new Promise((r) => (release = r)),
    local: () => good({ ksf: { error: "browser check" }, momentum: { from: "here", pending, points: points(100, 1) } }),
    site: () => good({ ksf: { from: "site", points: points(5, 9) }, momentum: { from: "site", pending: 0, points: points(100, 9) } }),
  });
  assert.equal(body(await a.get(q(""))).momentum.from, "site");
  assert.equal(a.filled, false);
  pending = 0;
  while (!a.filled) await new Promise((r) => setTimeout(r, 1)), release?.();
  later(1);
  a.renewAll();
  const d = body(await a.get(q("")));
  assert.equal(d.momentum.from, "here");
  assert.equal(d.momentum.points.v, 9);
  assert.equal(d.ksf.from, "site");
  // remembered for the next start
  assert.equal(store.run([["GET", "app:filled:7"]])[0].result, "1");
});

test("play time comes from the site when Steam doesn't say it, and is kept for when the site isn't there", async () => {
  const stats = (playtimeHours, lastPlayed) => ({ momentum: { pending: 0, stats: { playtimeHours, lastPlayed, achievements: null } }, ksf: {} });
  for (const owner of [true, false]) {
    let up = true, hours = null;
    const theirs = () => (up ? good(stats(343, 50)) : down());
    const { a, seen, later } = rig({ owner, local: () => good(stats(hours, 40)), site: theirs, ...(!owner && { standIn: async () => theirs() }) });
    await a.fill();
    const now = async () => (a.renewAll(), body(await a.get(q(""))).momentum.stats);
    assert.deepEqual(await now(), { playtimeHours: 343, lastPlayed: 50, achievements: null });
    up = false;
    later(3600);
    assert.equal((await now()).playtimeHours, 343);
    hours = 350; // (Steam says it again)
    later(3600);
    assert.deepEqual([(await now()).playtimeHours, (await now()).lastPlayed], [350, 40]);
    assert.ok(owner || !seen.site.length);
  }
});

test("a question asked with now=1 doesn't get an old answer, but one without a connection", async () => {
  let n = 0, up = true;
  const { a, seen, later } = rig({ local: () => (up ? good({ n: ++n }) : good({ error: "down" })), site: down });
  await a.get(q("recent=5&now=1"));
  assert.equal(body(await a.get(q("recent=5"))).n, 1);
  later(100);
  assert.equal(body(await a.get(q("recent=5&now=1"))).n, 2);
  assert.equal(seen.local.at(-1), "/api/surf?recent=5");
  up = false;
  later(100);
  assert.equal(body(await a.get(q("recent=5&now=1"))).n, 2);
});

test("a newer total here keeps its own points, over the site's days", () => {
  const d = withSitePoints(
    { momentum: { points: { total: 120, gained: "here", history: [["d1", 1], ["d3", 120]] } } },
    { momentum: { points: { total: 100, gained: "site", history: [["d1", 10], ["d2", 90], ["d3", 100]] } } },
  );
  assert.deepEqual(d.momentum.points, { total: 120, gained: "here", history: [["d1", 10], ["d2", 90], ["d3", 120]] });
});

test("the points chart's days: the site's with where they're estimated, this computer's when the site has none", () => {
  const here = () => ({ ksf: { points: { total: 120, history: [["d2", 60], ["d3", 120]], estUntil: "d2" } } });
  const old = withSitePoints(here(), { ksf: { points: { total: 120 } } });
  assert.deepEqual(old.ksf.points, here().ksf.points);
  const days = withSitePoints(here(), { ksf: { points: { total: 100, history: [["d1", 10], ["d2", 90]], estUntil: "d1" } } });
  assert.deepEqual(days.ksf.points, { total: 120, history: [["d1", 10], ["d2", 90], ["d3", 120]], estUntil: "d1" });
});

test("a points system the site doesn't have yet, or not all of, stays as it's worked out here", () => {
  const p = (total, more) => ({ total, ...more }), here = () => ({ momentum: { points: { total: 9, by: { mm: p(5), mm2: p(7) } } } });
  const by = (site) => withSitePoints(here(), { momentum: { points: { total: 9, history: [], by: site } } }).momentum.points.by;
  assert.deepEqual(by({ mm: p(6) }), { mm: p(6), mm2: p(7) });
  assert.deepEqual(by({ mm: p(6), mm2: p(3, { partial: true }) }).mm2, p(7));
  assert.deepEqual(by({ mm: p(6), mm2: p(8) }).mm2, p(8));
});

test("points gained: what's only estimated here goes by the site's days, what's measured here stays", () => {
  const mine = { total: 40048, history: [["d1", 45163], ["d2", 40048]], estUntil: "d1", gained: { day: { points: 1737, estimate: false }, week: { points: -5115, estimate: true }, year: { points: 40048, estimate: true } } };
  const site = { total: 40044, history: [["d1", 35795], ["d2", 40044]], estUntil: null, gained: { day: { points: 1727 }, week: { points: 4249, estimate: false, mine: 4790, others: -541 }, year: { points: null } } };
  const { by } = withSitePoints({ momentum: { points: { total: 1, by: { mm: mine } } } }, { momentum: { points: { total: 2, by: { mm: site } } } }).momentum.points;
  assert.deepEqual(by.mm.gained, { day: { points: 1737, estimate: false }, week: { points: 4253, estimate: false, mine: 4790, others: -537 }, year: { points: 40048, estimate: true } });
});

test("my stats come from the site at once while the ranks are still being worked out here", async () => {
  const { a } = rig({ owner: true, site: () => good({ momentum: { n: "site" } }), local: () => new Promise(() => {}) });
  assert.equal(body(await a.get(q(""))).momentum.n, "site");
});

test("slow here: the site is asked too, and the first good answer wins", async () => {
  const soon = (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 5)));
  const slow = rig({ local: () => new Promise(() => {}), site: () => good({ n: "site" }), wait: soon });
  assert.equal(body(await slow.a.get(q("boards=1"))).n, "site");
  const back = rig({ local: () => new Promise((r) => setTimeout(() => r(good({ n: "here" })), 15)), site: down, wait: soon });
  assert.equal(body(await back.a.get(q("boards=1"))).n, "here");
  // someone else's app never asks the site about "me", however long it takes
  const other = rig({ local: () => new Promise((r) => setTimeout(() => r(good({ n: "here" })), 15)), site: () => good({ n: "site" }), wait: soon });
  assert.equal(body(await other.a.get(q("closecalls=1"))).n, "here");
  assert.equal(other.seen.site.length, 0);
});

test("one player's stats, slow here: the site is asked much sooner than for the rest", async () => {
  const waits = [], soon = (ms) => (waits.push(ms), new Promise((r) => setTimeout(r, Math.min(ms, 5))));
  const { a } = rig({ local: () => new Promise(() => {}), site: () => good({ user: { id: 9 }, momentum: { n: "site" } }), wait: soon });
  assert.equal(body(await a.get(q("compare=9&solo=1"))).momentum.n, "site");
  assert.ok(Math.max(...waits) <= 15000);
});

test("after a run of mine: what's about it is asked for again, the rest isn't", async () => {
  let n = 0;
  const { a, later, store } = rig({ owner: true, local: (p) => (/step=1/.test(p) ? good({ momentum: { pending: 0 } }) : good({ map: "surf_x", n: ++n, momentum: { pending: 0 } }, "public, s-maxage=300, stale-while-revalidate=600")) });
  await a.fill();
  const asks = ["mappage=surf_x", "runs=surf_x", "recent=1", "mappage=surf_y", "mappage=surf_x&player=9", "ksf=bob&vs=1"];
  const all = async () => Promise.all(asks.map(async (x) => body(await a.get(q(x))).n));
  const first = await all();
  assert.deepEqual(await all(), first);
  later(10);
  a.ran("surf_X");
  const then = await all();
  assert.deepEqual(asks.filter((_, i) => then[i] !== first[i]), ["mappage=surf_x", "runs=surf_x", "recent=1"]);
  // (Momentum may not have had it yet: again until it must have. Also after the process was let go)
  later(200);
  const next = await all();
  assert.deepEqual(asks.filter((_, i) => next[i] !== then[i]), ["mappage=surf_x", "runs=surf_x", "recent=1"]);
  assert.deepEqual(await all(), next);
  assert.match(store.run([["GET", "app:ran"]])[0].result, /"surf_x":/);
});

test("a map's page and its group times, slow here: the same", async () => {
  for (const [ask, there] of [["mappage=surf_x", { map: "surf_x", total: 5, top: [] }], ["groups=surf_x", { map: "surf_x", momentum: {} }]]) {
    const waits = [], soon = (ms) => (waits.push(ms), new Promise((r) => setTimeout(r, Math.min(ms, 5))));
    const { a } = rig({ owner: true, local: (p) => (/step=1/.test(p) ? good({ momentum: { pending: 0 } }) : new Promise(() => {})), site: () => good(there), wait: soon });
    await a.fill();
    waits.length = 0;
    assert.equal(body(await a.get(q(ask))).map, "surf_x");
    assert.ok(Math.max(...waits) <= 15000, `${ask}: ${waits}`);
  }
});

test("my stats, slow here with the ranks in: the site's copy instead of an empty page, and the ones from here the next time", async () => {
  for (const owner of [true, false]) {
    let slow = false, release;
    const site = () => good({ ksf: {}, momentum: { n: "site", stats: {} } });
    const { a, later, store } = rig({
      owner, site, standIn: site, wait: () => new Promise((r) => setTimeout(r, 5)),
      local: () => (slow ? new Promise((r) => (release = () => r(good({ ksf: {}, momentum: { n: "here", pending: 0 } })))) : good({ ksf: {}, momentum: { n: "here", pending: 0 } })),
    });
    await a.fill();
    assert.equal(a.filled, true);
    slow = true;
    assert.equal(body(await a.get(q(""))).momentum.n, "site");
    release();
    slow = false;
    later(3600);
    assert.equal(body(await a.get(q(""))).momentum.n, "here");
    store.close();
  }
});

test("reload, and it's slow: the saved answer after a while instead of nothing", async () => {
  let slow = false;
  const { a, later } = rig({ local: () => (slow ? new Promise(() => {}) : good({ n: 1 })), site: down, wait: () => new Promise((r) => setTimeout(r, 5)) });
  await a.get(q("boards=1"));
  later(1);
  a.renewAll();
  slow = true;
  const got = await a.get(q("boards=1"));
  assert.equal(body(got).n, 1);
  assert.ok(got.headers["x-surf-saved"]);
});

test("someone else's stats: from the site's look-up of them until their ranks are in", async () => {
  let pending = 2, release;
  const { a, seen, later } = rig({
    owner: false, site: () => good({ momentum: { n: "the owner's" } }), standIn: () => good({ ksf: {}, momentum: { n: "looked up" } }),
    wait: () => new Promise((r) => (release = r)), local: () => good({ ksf: {}, momentum: { n: "here", pending } }),
  });
  assert.equal(body(await a.get(q(""))).momentum.n, "looked up");
  assert.deepEqual(body(await a.get(q("step=1"))), { momentum: { n: "looked up" } });
  pending = 0;
  while (!a.filled) await new Promise((r) => setTimeout(r, 1)), release?.();
  later(1);
  a.renewAll();
  assert.equal(body(await a.get(q(""))).momentum.n, "here");
  assert.equal(seen.site.length, 0);
});

test("the first time: the ranks from here as soon as there are more than on the site, and a pause only when nothing new comes in", async () => {
  let ranked = 5, release;
  const waits = [], stats = (hours) => ({ playtimeHours: hours });
  const { a, seen } = rig({
    owner: false, site: down, standIn: () => good({ ksf: { n: "ksf" }, momentum: { n: "site", bestFrom: 18, pending: 75, stats: stats(900) } }),
    wait: (ms) => new Promise((r) => (waits.push(ms), (release = r))),
    local: () => good({ ksf: {}, momentum: { n: "here", bestFrom: ranked, pending: 93 - ranked, wrPending: 360, stats: stats(null) } }),
  });
  const next = async () => { release(); await new Promise((r) => setTimeout(r, 5)); };
  assert.equal(body(await a.get(q("step=1"))).momentum.n, "site");
  ranked = 58;
  await next();
  const step = body(await a.get(q("step=1")));
  assert.deepEqual([step.momentum.n, step.momentum.bestFrom, step.momentum.stats.playtimeHours, "ksf" in step], ["here", 58, 900, false]);
  const page = body(await a.get(q("")));
  assert.deepEqual([page.momentum.n, page.ksf.n], ["here", "ksf"]);
  assert.equal(a.filled, false);
  await next();
  assert.deepEqual(waits.filter((ms) => ms <= 10000).slice(-3), [4500, 4500, 10000]);
  assert.equal(seen.site.length, 0);
});

test("nobody said who they are: what's about me says so, and never comes from anywhere", async () => {
  const { a, seen } = rig({ me: null, local: () => good({ n: "here" }), site: () => good({ n: "the owner's" }) });
  for (const s of ["share=surf_x", "compare=bob", "recommend=", "completion=", "ksf-parses=", "ksf-records=", "ksf-zones=", "ksf=bob&vs=1", "goals=surf_x", "closecalls=1", "runs=5"]) assert.deepEqual(body(await a.get(q(s))), { error: WHO }, s);
  assert.deepEqual(body(await a.get(q(""))), { ksf: { error: WHO } });
  assert.deepEqual([seen.local, seen.site], [[], []]);
  // look-ups of other people work the same
  assert.equal(body(await a.get(q("compare=bob&solo=1"))).n, "here");
  a.fill();
  assert.equal(seen.local.length, 1);
});

test("nobody said who they are: maps come without the site owner's runs", async () => {
  const list = { maps: [{ map: "surf_x", tier: 1, done: true, group: "g1" }, { map: "surf_y", tier: 2 }], done: 1, level: 5 };
  const map = { map: "surf_x", total: 9, me: { time: "1:00" }, runs: { runs: [1], tracks: [1] }, wr: { by: "a", mine: true }, top: [{ rank: 1, mine: true }, { rank: 2, mine: false }], incomplete: false };
  const { a } = rig({ me: null, local: down, site: (p) => good(/mappage/.test(p) ? map : list) });
  assert.deepEqual(body(await a.get(q("maps=1"))), { maps: [{ map: "surf_x", tier: 1 }, { map: "surf_y", tier: 2 }], done: 0, level: 1 });
  const ksf = rig({ me: null, local: down, site: () => good({ maps: [{ map: "surf_x", tier: 1, done: true, mine: { time: "1:00" } }], done: 1 }) }).a;
  assert.deepEqual(body(await ksf.get(q("ksf-maps=all"))), { maps: [{ map: "surf_x", tier: 1 }], done: 0 });
  assert.deepEqual(body(await a.get(q("mappage=surf_x"))), { map: "surf_x", total: 9, me: null, runs: { runs: [], tracks: [] }, wr: { by: "a", mine: false }, top: [{ rank: 1, mine: false }, { rank: 2, mine: false }], incomplete: false });
});

test("the site's answers say who its owner is, not who I am", async () => {
  const site = (p) => good(/ksf/.test(p) ? { rows: [{ rank: 1, me: true }, { rank: 2 }] } : { user: { id: /me/.test(p) ? 7 : 60 }, self: !/me/.test(p) });
  const { a } = rig({ local: down, site });
  assert.equal(body(await a.get(q("completion=owner"))).self, false);
  assert.equal(body(await a.get(q("completion=me"))).self, true);
  assert.equal(body(await a.get(q("ksf-board=surf_x"))).rows[0].me, false);
  const owner = rig({ owner: true, me: 60, local: down, site });
  assert.equal(body(await owner.a.get(q("completion=owner"))).self, true);
});

test("something slow about me is asked of the site by name", async () => {
  assert.equal(namedFor(q("completion="), 7), "/api/surf?completion=7");
  assert.equal(namedFor(q("recommend=&t=5"), 7), "/api/surf?recommend=7&t=5");
  for (const s of ["all=1", "step=1", "ksf-parses=", "share=surf_x"]) assert.equal(namedFor(q(s), 7), null, s);
  const { a, seen } = rig({ local: () => new Promise(() => {}), site: () => ({ status: 200, headers: {}, body: JSON.stringify({ self: false, user: { id: 7 }, maps: [] }) }), wait: async () => {} });
  assert.equal(JSON.parse((await a.get(q("completion="))).body).self, true);
  assert.deepEqual(seen.site, ["/api/surf?completion=7"]);
});

test("a site older than the app: its stats aren't the answer to a new question", async () => {
  const stats = { status: 200, headers: {}, body: JSON.stringify({ ksf: { stats: {} }, momentum: { stats: {} } }) };
  const records = { status: 200, headers: {}, body: JSON.stringify({ self: true, maps: [{ map: "surf_x" }] }) };
  for (const owner of [true, false]) {
    const { a, seen } = rig({ owner, local: () => records, site: () => stats, wait: async () => {} });
    assert.equal(body(await a.get(q("ksf-records="))).maps.length, 1);
    assert.ok(seen.local.includes("/api/surf?ksf-records="));
    const broken = rig({ owner, local: down, site: () => stats, wait: async () => {} });
    assert.match(body(await broken.a.get(q("ksf-records=bob"))).error, /DISCONNECTED/);
  }
});

test("the app's own checks are worked out here only, and my stats without the site's part don't take the others' place", async () => {
  const { a, seen } = rig({ local: () => good({ here: true }), site: () => good({ momentum: { points: { history: [1] } } }) });
  assert.deepEqual(body(await a.get(q("all=1"), { here: true })), { here: true });
  assert.deepEqual(body(await a.get(q(""), { here: true })), { here: true });
  assert.equal(seen.site.length, 0);
  await a.get(q("goals=surf_a"), { here: true });
  const before = seen.local.length;
  await a.get(q("goals=surf_a"), { here: true });
  assert.equal(seen.local.length, before, "kept like any other");
  await a.get(q(""), { here: true });
  assert.equal(seen.local.length, before + 1, "my stats aren't");
  const broken = rig({ local: down, site: () => good({}) });
  const said = await broken.a.get(q("all=1"), { here: true }).catch(() => null);
  assert.ok(!said || said.status >= 400);
  assert.equal(broken.seen.site.length, 0);
});
test("the site isn't asked again about what isn't there, and isn't asked for being slow when there's an older answer", async () => {
  const { a, seen } = rig({ owner: true, local: (p) => good({ error: /share/.test(p) ? "I don't have a pb on surf_x." : "api.momentum-mod.org answered 503" }), site: () => good({ n: "site" }) });
  assert.match(body(await a.get(q("share=surf_x&track=wr"))).error, /don't have/);
  assert.equal(seen.site.length, 0);
  assert.equal(body(await a.get(q("board=surf_x"))).n, "site");
  let slow = false, let_go;
  const old = rig({ local: () => (slow ? new Promise((r) => (let_go = () => r(good({ n: 2 })))) : good({ n: 1 }, "public, s-maxage=10, stale-while-revalidate=10")), site: () => good({ n: "site" }), wait: (ms) => new Promise((r) => setTimeout(r, ms / 1000)) });
  assert.equal(body(await old.a.get(q("boards=1"))).n, 1);
  slow = true;
  old.later(100);
  assert.equal(body(await old.a.get(q("boards=1"))).n, 1); // (the old one, as the new one takes long)
  let_go();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(body(await old.a.get(q("boards=1"))).n, 2);
  assert.equal(old.seen.site.length, 0);
});

test("the site's part of my points is asked for once an hour, also after the process was let go", async () => {
  const mine = (from) => good({ ksf: { from }, momentum: { from, pending: 0, points: { total: 1, v: from, history: [] } } }), rest = { local: () => mine("here"), site: () => mine("site") };
  const { a, seen, store, later } = rig({ owner: true, ...rest });
  store.run([["SET", "app:filled:7", "1"]]);
  const b = answers({ store, me: 7, owner: true, now: () => 1e12 + 600000, wait: () => new Promise(() => {}), local: rest.local, site: async (p) => (seen.site.push(p), rest.site()) });
  assert.equal(body(await b.get(q(""))).momentum.points.v, "site");
  assert.equal(seen.site.length, 1);
  b.renewAll();
  await b.get(q(""));
  const c = answers({ store, me: 7, owner: true, now: () => 1e12 + 1200000, wait: () => new Promise(() => {}), local: rest.local, site: async (p) => (seen.site.push(p), rest.site()) });
  c.renewAll();
  assert.equal(body(await c.get(q(""))).momentum.points.v, "site");
  assert.equal(seen.site.length, 1);
  void a, later;
});

test("my stats' own page: the saved answer at once however old, and the new one when it asks again", async () => {
  let n = "old", release;
  const { a, seen, later, store } = rig({
    owner: false, site: down, standIn: down, wait: (ms) => (ms > 60000 ? new Promise(() => {}) : new Promise((r) => setTimeout(r, 5))),
    local: () => (n === "old" ? good({ ksf: {}, momentum: { n, pending: 0 } }) : new Promise((r) => (release = () => r(good({ ksf: {}, momentum: { n, pending: 0 } }))))),
  });
  store.run([["SET", "app:filled:7", "1"]]);
  await a.get(q(""), { soon: true });
  later(86400);
  n = "new";
  // (opened twice while the new one is worked out: at once both times, and it's asked for once)
  for (let i = 0; i < 2; i++) {
    const got = await a.get(q(""), { soon: true });
    assert.equal(body(got).momentum.n, "old");
    assert.equal(got.headers.age, "86400"); // (the page asks again because of it)
    assert.ok(got.headers["x-surf-saved"]);
  }
  const asked = () => seen.local.filter((p) => p === "/api/surf?").length;
  assert.equal(asked(), 2);
  // (it takes longer than others would wait)
  const again = a.get(q(""), { patient: true });
  await new Promise((r) => setTimeout(r, 30));
  release();
  assert.equal(body(await again).momentum.n, "new");
  assert.equal(asked(), 2);
});

test("my stats' own page: the new answer can't be had, and it asks again: the old one, not an error", async () => {
  let ok = true;
  const { a, later, store } = rig({ owner: false, site: down, standIn: down, local: () => (ok ? good({ ksf: {}, momentum: { n: "old", pending: 0 } }) : down()) });
  store.run([["SET", "app:filled:7", "1"]]);
  await a.get(q(""));
  later(86400);
  ok = false;
  assert.equal(body(await a.get(q(""), { soon: true })).momentum.n, "old");
  assert.equal(body(await a.get(q(""), { patient: true })).momentum.n, "old");
});

test("an old answer isn't given at once to a page that asks only once, nor after “reload”", async () => {
  for (const reload of [false, true]) {
    let n = "old";
    const { a, later, store } = rig({ owner: false, site: down, standIn: down, local: () => good({ ksf: {}, momentum: { n, pending: 0 } }) });
    store.run([["SET", "app:filled:7", "1"]]);
    await a.get(q(""));
    later(86400);
    n = "new";
    if (reload) a.renewAll();
    assert.equal(body(await a.get(q(""), { soon: reload })).momentum.n, "new");
  }
});

test("the day's points, where they're only estimated: what each new pb gave, not what the total grew by since the day before", () => {
  const now = 1e12, H = 3600000, r = (map, h, gain, more) => ({ map, date: now - h * H, group: "g5", pbFrom: "g6", pbGainBy: { mm2: gain == null ? undefined : { gain, estimate: true } }, ...more });
  const data = (recent, day = { points: 584, estimate: true, since: now - 46 * H }) => ({ momentum: { recent, points: { by: { mm2: { gained: { day } }, mm: { gained: { day: { points: -181, estimate: false } } } } } } }), of = (d) => withDays(d, now).momentum.points.by;
  const by = of(data([r("surf_race", 12, 24), r("surf_new", 15, 47, { pbFrom: null, group: null }), r("surf_beta", 16, null, { status: "beta" }), r("surf_old", 30, 200)]));
  assert.equal(by.mm2.gained.day.estimate, false); // (no ≈)
  assert.deepEqual([by.mm2.gained.day.points, by.mm2.gained.day.since, by.mm2.gained.day.changes.map((c) => [c.map, c.from, c.to, c.points]), by.mm.gained.day.points], [71, now - 24 * H, [["surf_new", null, "no group", 47], ["surf_race", "g6", "g5", 24]], -181]);
  // nothing new is nothing gained
  assert.equal(of(data([r("surf_old", 30, 200)])).mm2.gained.day.points, 0);
  // (more pbs that day than it has, or one it isn't known of: as it was)
  for (const list of [[r("surf_a", 1, 5)], [r("surf_a", 1, null), r("surf_old", 30, 5)], []]) assert.equal(of(data(list)).mm2.gained.day.points, 584);
  assert.equal(withDays(null), null);
});

test("the site's owner, while the ranks aren't in: a site that never answers isn't waited for", async () => {
  const soon = (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 5))), never = () => new Promise(() => {});
  const hung = rig({ owner: true, wait: soon, site: never, local: () => good({ momentum: { pending: 3, maps: [{ map: "surf_a" }] }, n: "here" }) });
  assert.equal(body(await hung.a.get(q("all=1"))).n, "here");
  // slow, and nothing here either: the site's, when it comes
  const slow = rig({ owner: true, wait: soon, site: () => new Promise((r) => setTimeout(() => r(good({ n: "site" })), 30)), local: down });
  assert.equal(body(await slow.a.get(q("all=1"))).n, "site");
  // quick: nothing is worked out here for it
  const quick = rig({ owner: true, wait: never, site: () => good({ n: "site" }), local: never });
  assert.equal(body(await quick.a.get(q("all=1"))).n, "site");
  assert.equal(quick.seen.local.filter((p) => p.includes("all=1")).length, 0);
});
