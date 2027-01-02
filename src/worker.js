// A background process of the app (src/backend.js starts it), so working things out never makes the window stutter.
// role "stats": /api/surf's answers and replay files. role "maps": converts maps; there can be a few. role "runs": looks
// at the movement in my own runs, and puts my best stages together.
import { mkdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { net } from "electron";
import { withDays } from "./day-gain.js";
import { KEY as BETAS, Unfinished, seedBeta } from "./beta.js";
import { Files } from "./files.js";
import { API, background, call as asking, gate } from "./gate.js";
import { HASH, SITE, STORE_URL, again, call, install, replayFiles, sha1 } from "./net.js";
import { troubles, watched } from "./trouble.js";

// (a Momentum ID nobody has: a player without runs, for when nobody said who they are)
const NOBODY = 2 ** 31 - 1;
const { role, dir, me } = JSON.parse(process.argv.at(-1));
const files = new Files(join(dir, "files"));
// Chromium's own network code: the computer's proxy settings and certificates work, as in a browser
let asked = 0; // requests that aren't answered yet
const send = (input, init) => (asked++, net.fetch(input, init).finally(() => asked--)), momentum = gate(send);
const steady = again(send);
const out = watched((input, init) => (API.test(input?.url || input) ? momentum : steady)(input, init));
// (it has tries of its own)
const replays = replayFiles({ files, fetch: watched(send) });
const json = (status, data) => ({ status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }, body: Buffer.from(JSON.stringify(data)) });

let handle, working = () => false; // working: it's at something nobody is waiting for
if (role === "maps") {
  install({ fetch: out, replays });
  const { mapPart } = await import("./maps.js");
  handle = async ({ url }) => {
    try {
      return { status: 200, headers: { "content-type": "application/octet-stream", "cache-control": "no-store" }, file: await mapPart(new URL(url).searchParams, { files }) };
    } catch (err) {
      return json(err.status || 502, { error: String(err.message || err).slice(0, 200) });
    }
  };
} else if (role === "runs") {
  const { studyRun } = await import("./study-run.js");
  handle = async ({ path, wr, join, ported }) => {
    // (is there a newer version of a ported map: src/ported.js)
    if (ported) {
      const { look, porter } = await import("./ported.js"), get = async (url) => {
        const res = await out(url, { signal: AbortSignal.timeout(20000) });
        if (!res.ok) throw Object.assign(new Error(`momentum mod answered ${res.status}`), { status: res.status });
        return res.json();
      };
      return look(ported, await porter({ get, API: "https://api.momentum-mod.org/v1" }));
    }
    // (the files of my best stages → one replay, kept like a downloaded one)
    if (join) {
      const { join: joined } = await import("./join.js"), read = new Map();
      for (const p of new Set([join.base, ...join.pieces])) read.set(p, await readFile(p));
      const { file, time } = joined(read.get(join.base), join.pieces.map((p) => read.get(p))), hash = sha1(file);
      await files.save(`replays/${hash}.mtv`, file);
      return { hash, time };
    }
    const theirs = wr ? await replays.momentum(wr).catch(() => null) : null, seen = studyRun(await readFile(path), theirs);
    // (without the record's replay there's nothing to say yet: src/study.js asks again)
    return { ...seen, again: !!wr && !theirs };
  };
} else {
  mkdirSync(dir, { recursive: true });
  const { Store } = await import("./store.js");
  // (one each: what the site's code keeps about "me" is only ever one player's)
  const store = new Store(join(dir, me.owner ? "surf.db" : `surf-${me.id ?? "nobody"}.db`));
  install({ fetch: out, store, replays });
  seedBeta(store);
  // the settings the site's code reads: the database above, whose stats are "mine", and none of the site's limits on
  // processor time (those are for its free server)
  Object.assign(process.env, {
    KV_REST_API_URL: STORE_URL, KV_REST_API_TOKEN: "local", CPU_DAY_MIN: "100000", CPU_MONTH_MIN: "1000000", CPU_BROWSER_MIN: "100000", CPU_BROWSER_MONTH_MIN: "1000000",
    // (a player's beta maps can take minutes to look up: the rest of their stats don't wait longer than this for them)
    BETA_WAIT_MS: "2500",
    MOMENTUM_USER_ID: String(me.id ?? NOBODY), ...(me.steam && { STEAM_ID: me.steam, KSF_STEAM_ID: me.steam }),
  });
  const { default: surf } = await import("../site/api/surf.js");
  const { parseReplay } = await import("../site/public/surf-mtv.js");
  const { answerKey, answers } = await import("./answers.js");
  const { History, named } = await import("./history.js");
  const { Betas, listed } = await import("./grab.js");
  const { shot } = await import("./before.js");
  const { KSF_MAPS, newMaps, readRecords, recordsOn } = await import("./records.js");
  const { aim, alike, betterOn, pairs, placeFor, pointsAt, roomIn, roughPlace } = await import("./both.js");
  const { Worth } = await import("./worth.js");
  const { quarters, usualHere, wholeRun } = await import("./predict.js");
  const { levelAt, onMomentum: levels, rankAt } = await import("./level.js");
  const { recordStart } = await import("./speed.js");
  const { ahead, behindMe, behindOnKsf, byRisk, byRoom, inTop } = await import("./ahead.js");
  const { tracksOf } = await import("./hunter.js");
  const { bestIn, mapsFor, weekOf } = await import("./challenge.js");
  let hunting = null; // the stages and bonuses of my maps are being looked up
  const history = new History({ me: me.id, store, fetch: out });
  const local = (path, req = {}) => call(surf, { url: path, ...req });
  const site = async (path, init) => {
    const res = await out(SITE + path, { signal: AbortSignal.timeout(60000), ...init });
    return { status: res.status, headers: Object.fromEntries(res.headers), body: Buffer.from(await res.arrayBuffer()) };
  };
  // someone else's stats, put together like the site's /surf: Momentum's half from its "find your stats", ksf's from here
  const { getKsf, parseSteamID } = await import("../site/lib/surf.js");
  const standIn = async () => {
    const [res, ksf] = await Promise.all([site(`/api/surf?compare=${me.id}&solo=1`), getKsf(process.env).catch((err) => ({ error: String(err?.message || err).slice(0, 200) }))]);
    const { error, momentum } = JSON.parse(res.body.toString());
    if (error || !momentum || momentum.error) throw new Error(error || momentum?.error || "no stats on the site");
    return { status: 200, headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=21600" }, body: Buffer.from(JSON.stringify({ ksf, momentum })) };
  };
  // (my ranks, a few hundred questions: never ahead of what's clicked, not even the first ones of a batch. src/gate.js)
  const RANKS = { get: () => Infinity, set() {} };
  const all = answers({ store, local, quiet: (path) => background.run(true, () => local(path)), soon: (path) => background.run(false, () => asking.run(RANKS, () => local(path))), site, ...(!me.owner && { standIn }), owner: me.owner, me: me.id, check: async (q, d) => (me.id != null && q.has("recommend") && d.user?.id === me.id ? unfinished.only(d, { again: q.has("again") }) : withDays(d)) });
  working = () => all.working || !!hunting;
  const passOn = ({ status, headers, body }) => ({ status, headers: { "content-type": headers["content-type"] || "application/json; charset=utf-8" }, body });

  const get = async (url) => {
    const res = await out(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Object.assign(new Error(`momentum mod answered ${res.status}`), { status: res.status });
    return res.json();
  };
  const worth = new Worth({ get, me: me.id });
  const unfinished = new Unfinished({ mine: async (id) => (await get(`https://api.momentum-mod.org/v1/maps/${id}/leaderboard?gamemode=1&trackType=0&trackNum=1&style=0&userIDs=${me.id}`)).data });
  // → (map) → its id: from my own ranks, else asked for by name (null: not on Momentum)
  const mapIds = () => {
    const saved = me.id == null ? [] : store.run([["HGETALL", `surf:momentum:${me.id}`]])[0].result || [], ids = new Map();
    for (let i = 1; i < saved.length; i += 2) ids.set(String(JSON.parse(saved[i]).name || "").toLowerCase(), Number(saved[i - 1]));
    return async (map) => ids.get(map) ?? worth.idOf(map).catch((err) => (err.status === 404 ? null : Promise.reject(err)));
  };
  // something for each of these maps, kept for a while. what: its name in the store · of(id, m): asked for when it isn't there
  // every map on Momentum (null: couldn't be read), and what points go by of one of them
  const mapList = () => all.get(new URLSearchParams("maps=1"), { here: true }).then((a) => JSON.parse(a.body.toString()).maps || null, () => null);
  const about = (list, is) => {
    const m = list?.find(is);
    return { tier: m?.tier ?? null, status: m?.beta ? "beta" : m?.ranked === false ? "unranked" : null };
  };
  const statusOf = (e) => (e.lbType === 1 ? "unranked" : e.beta ? "beta" : null);
  const forMaps = async (what, maps, keep, sign, of) => {
    const key = `app:${what}:${me.id ?? "nobody"}`, now = Date.now(), read = () => Object.fromEntries(Object.entries(JSON.parse(store.run([["GET", key]])[0].result || "{}")).filter(([, x]) => now - x.at < keep));
    const had = read(), idOf = mapIds(), out = {}, found = {};
    await Promise.all(maps.map(async (m) => {
      const name = m.map, k = had[name];
      if (k && k.sign === sign(m)) return void (out[name] = k.d);
      try {
        const id = await idOf(name);
        found[name] = { at: now, sign: sign(m), d: (out[name] = id == null ? null : await of(id, m)) };
      } catch (err) {
        console.error(`couldn't look at ${name}:`, err.message);
      }
    }));
    // (read again: another batch can have been kept meanwhile)
    if (Object.keys(found).length) store.run([["SET", key, JSON.stringify({ ...read(), ...found })]]);
    return out;
  };
  const watched = new Map(); // the maps I watch → their ids on Momentum
  const HOUR = 3600000, asked10 = 10 * 60000, LOOKED = 30;
  const said = async (path) => {
    const d = JSON.parse((await local(path)).body.toString());
    if (d.error) throw new Error(d.error);
    return d;
  };

  // my runs on beta maps (src/grab.js). They're the ones on the list that src/beta.js starts, and the ones I've finished,
  // which can be newer than that: those are with my ranks
  const noneKey = `app:betas:${me.id}`, betas = new Betas({ me: me.id, get, kept: { get: () => JSON.parse(store.run([["GET", noneKey]])[0].result || "{}"), set: (d) => store.run([["SET", noneKey, JSON.stringify(d)]]) } });
  const betaRuns = () => {
    const ranks = store.run([["HGETALL", `surf:momentum:${me.id}`]])[0].result || [], own = new Map();
    for (let i = 1; i < ranks.length; i += 2) {
      const e = JSON.parse(ranks[i]), id = Number(ranks[i - 1]);
      if (e.beta && e.name) own.set(id, { id, map: e.name.toLowerCase() });
    }
    const all = JSON.parse(store.run([["GET", BETAS]])[0].result || "null")?.maps || [];
    return betas.runs(all.map((m) => ({ id: m.id, map: m.map.toLowerCase() })), [...own.values()]);
  };

  const jobs = {
    // the records a map has had (src/records.js), kept for an hour
    async records({ map }) {
      const key = `app:records:${me.id ?? "nobody"}:${map}`, kept = JSON.parse(store.run([["GET", key]])[0].result || "null");
      if (kept && Date.now() - kept.at < HOUR) return kept.d;
      try {
        const d = await readRecords({ map, me: me.id, get });
        store.run([["SET", key, JSON.stringify({ at: Date.now(), d })]]);
        return d;
      } catch (err) {
        if (kept) return kept.d;
        throw err;
      }
    },
    // maps on Momentum that weren't there before (src/alerts.js)
    newMaps: ({ known }) => background.run(true, () => newMaps({ known, get })),
    reload: () => all.renewAll(),
    ran: ({ map }) => all.ran(map),
    // my times on ksf as they are now, for the second screen (src/ksf-now.js): straight from ksf, not the kept answers
    ksfTimes: () => background.run(true, async () => {
      const ask = async (path) => JSON.parse((await local(path)).body.toString()), [d, z] = await Promise.all([ask(`/api/surf?ksf=${me.steam}`), ask("/api/surf?ksf-zones=")]);
      if (d.error) return { error: d.error };
      return { maps: d.maps?.list.map(({ map, time, label, wrDiff, finishes, date }) => ({ map, time, label, wrDiff, finishes, date })) || null, zones: z.maps || null, stats: d.stats || null };
    }),
    // a replay file from this computer: kept under its hash, like a downloaded one → what it is
    async replay({ bytes }) {
      const buf = Buffer.from(bytes), hash = sha1(buf);
      const run = parseReplay(buf);
      if (!run?.map) throw new Error("that isn't a Momentum Mod replay");
      await files.save(`replays/${hash}.mtv`, buf);
      return { hash, map: run.map.toLowerCase(), player: run.player || "", time: run.time };
    },
    // a Steam ID (or a profile link with one in it) → that player at once, or null: it isn't one
    async steam({ text }) {
      const id = parseSteamID(/steamcommunity\.com\/profiles\/([^/?#]+)/i.exec(text)?.[1] || text);
      if (!id) return null;
      const res = await out(`https://api.momentum-mod.org/v1/users?steamID=${id.steam64}`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error("momentum mod isn't answering right now, try again in a bit");
      const u = (await res.json()).data?.[0];
      return u ? { me: { id: u.id, alias: u.alias, avatar: u.avatarURL || null, steam: id.steam64 } } : { error: "that steam account hasn't played momentum mod" };
    },
    // where I am on Momentum's leaderboards now, on the maps I'm in the top 10 of and the ones with these ids (src/alerts.js)
    async tops({ ids = [] }) {
      if (me.id == null) return [];
      const saved = store.run([["HGETALL", `surf:momentum:${me.id}`]])[0].result || [], maps = new Map();
      for (let i = 1; i < saved.length; i += 2) {
        const e = JSON.parse(saved[i]);
        if (inTop(e) || ids.includes(Number(saved[i - 1]))) maps.set(Number(saved[i - 1]), e.name || e.map || "a map");
      }
      return background.run(true, () => Promise.all([...maps].map(async ([id, map]) => {
        const res = await out(`https://api.momentum-mod.org/v1/maps/${id}/leaderboard?gamemode=1&trackType=0&trackNum=1&style=0&userIDs=${me.id}`).catch(() => null);
        const d = res?.ok && (await res.json().catch(() => null));
        return Array.isArray(d?.data) ? { id, map, rank: d.data[0]?.rank ?? null } : { id, map, failed: true };
      })));
    },
    // the two runs one of mine is compared with: my pb on Momentum and the world record, with their checkpoints
    // (track: "main", or a stage's or bonus's: "s2", "b1")
    async against({ map, track }) {
      const one = async (which) => {
        const d = JSON.parse((await local(`/api/surf?share=${encodeURIComponent(map)}&track=${which}`)).body.toString()), hash = /\/runs\/([0-9a-f]{40})$/.exec(d.replay || "")?.[1];
        if (!hash) return null;
        const run = parseReplay(await replays.momentum(hash));
        return { hash, player: run.player || "", by: d.by || run.player || "", time: run.time, date: run.date, points: run.points };
      };
      const record = track === "main" ? "wr" : `${track}_wr`;
      const [pb, wr] = await Promise.all([me.id == null ? null : one(track === "main" ? "pb" : track).catch(() => null), one(record).catch(() => new Promise((r) => setTimeout(r, 2000)).then(() => one(record))).catch((err) => (console.error("couldn't read the record:", err.message), null))]);
      return { pb, wr };
    },
    // every run of mine on Momentum: [{ map, time, date, track }], newest first (map: null when it isn't on its list)
    async history() {
      const [runs, list] = await Promise.all([history.get(), all.get(new URLSearchParams("maps=1"), { here: true }).then((a) => JSON.parse(a.body.toString()).maps, () => null)]);
      return named(runs, list);
    },
    // my pbs Momentum has a replay of (src/grab.js)
    myReplays: ({ part }) => listed({ me: me.id, get, betas: part === "betas" ? () => betaRuns() : null }),
    // everything a wipe would take away, as it is now (src/before.js). Only asked from here, not the site; what the site
    // said before about the days my points were saved on is on this computer already
    before: ({ quiet = false } = {}) => (quiet ? background.run(true, () => jobs.stats10()) : momentum.hurry(() => jobs.stats10())),
    async stats10() {
      all.fill();
      // (the beta maps are a minute's worth of questions, of another kind than my places: both at once, right after my runs)
      const first = history.get(), early = first.then(() => betaRuns());
      early.catch(() => {}); // (said below, unless something else went wrong before)
      const [runs, list, mine, every] = await Promise.all([first, all.get(new URLSearchParams("maps=1"), { here: true }).then((a) => JSON.parse(a.body.toString()).maps), said("/api/surf"), said("/api/surf?all=1")]);
      const kept = store.answer(answerKey(new URLSearchParams())), old = kept && JSON.parse(gunzipSync(kept.body)).momentum;
      // (and the ones I've finished that it didn't ask about: they weren't on the list of them, or had nothing of mine an hour ago)
      const beta = await early, more = (every.momentum?.maps || []).filter((m) => m.status && m.mapID != null && !beta.asked.has(m.mapID));
      const others = await betas.runs([], more.map((m) => ({ id: m.mapID, map: m.map.toLowerCase() })));
      const failed = beta.failed + others.failed;
      if (failed) throw new Error(`${failed === 1 ? "one" : failed} of the beta maps couldn't be read right now (${beta.why || others.why}), try again in a minute`);
      return shot({ runs: named(runs, list).map((r, i) => ({ id: runs[i][0], ...r })), betas: [...beta.runs, ...others.runs], mine: mine.momentum, every: every.momentum, old });
    },
    // the stages and bonuses of the ranked maps I've finished, and which of them I have (src/hunter.js). What each map has is looked
    // up once a week, in the background: left says how many aren't in yet → { maps, done, levels, left }
    async tracks() {
      // (like the page of my stats: on a first start the site's answer will do, until my ranks are worked out here)
      const [every, runs] = await Promise.all([all.get(new URLSearchParams("all=1")).then((a) => JSON.parse(a.body.toString())), history.get()]);
      if (every.error || every.momentum?.error) throw new Error(every.error || every.momentum.error);
      const pbs = every.momentum?.maps || [], mine = pbs.filter((m) => m.status == null && m.mapID != null), key = "app:tracks", now = Date.now();
      const read = () => JSON.parse(store.run([["GET", key]])[0].result || "{}"), kept = read(), todo = mine.filter((m) => !(now - kept[m.mapID]?.at < 7 * 24 * HOUR));
      if (todo.length && !hunting) {
        hunting = background.run(true, async () => {
          for (let i = 0; i < todo.length; i += 8) {
            const found = await Promise.all(todo.slice(i, i + 8).map(({ mapID: id }) => get(`https://api.momentum-mod.org/v1/maps/${id}/leaderboardStats`).then((d) => [id, { at: Date.now(), tracks: tracksOf(d) }], (err) => (err.status === 403 || err.status === 404 ? [id, { at: Date.now(), tracks: [] }] : (console.error("couldn't look at a map's stages:", err.message), null)))));
            store.run([["SET", key, JSON.stringify({ ...read(), ...Object.fromEntries(found.filter(Boolean)) })]]);
          }
        }).finally(() => (hunting = null));
      }
      return {
        maps: mine.filter((m) => kept[m.mapID]).map((m) => ({ id: m.mapID, map: m.map, tier: m.tier, total: m.total, tracks: kept[m.mapID].tracks })), left: mine.filter((m) => !kept[m.mapID]).length,
        done: [...new Set(runs.filter((r) => r[2] === 1 || r[2] === 2).map((r) => `${r[1]} ${r[2]} ${r[3]}`))], levels: levels(pbs, null).map(({ tier, rank, total, level }) => ({ tier, rank, total, level })),
      };
    },
    // a challenge with somebody (src/challenge.js): the week's three maps, and both players' fastest times of that week
    async race({ id, level, back }) {
      if (me.id == null) throw new Error("say who you are first, in the settings");
      const maps = await mapList(), week = weekOf(Date.now(), back);
      if (!maps) throw new Error("momentum mod's list of maps couldn't be read");
      const best = async (user, map) => {
        const runs = [];
        for (let i = 0; i < 10; i++) {
          const { data = [] } = await get(`https://api.momentum-mod.org/v1/runs?userID=${user}&mapID=${map}&gamemode=1&trackType=0&trackNum=1&style=0&take=100&skip=${i * 100}`);
          runs.push(...data);
          // (the newest come first)
          if (data.length < 100 || Date.parse(data.at(-1).createdAt) < week.from) break;
        }
        return bestIn(runs, week);
      };
      const rows = await Promise.all(mapsFor(maps, me.id, id, week, level).map(async (m) => {
        const [mine, theirs] = await Promise.all([best(me.id, m.id), best(id, m.id)]);
        return { map: m.map, tier: m.tier, me: mine, them: theirs };
      }));
      return { week, level, rows };
    },
    // the times of these players on a map → [{ user, time, rank, date }], or null: it isn't on Momentum (src/following.js board)
    async timesOf({ map, users }) {
      const id = await mapIds()(map);
      if (id == null) return null;
      const d = await get(`https://api.momentum-mod.org/v1/maps/${id}/leaderboard?gamemode=1&trackType=0&trackNum=1&style=0&userIDs=${users.join(",")}&take=${users.length}`);
      return (d.data || []).map((e) => ({ user: e.userID ?? e.user?.id, time: e.time, rank: e.rank, date: Date.parse(e.createdAt) || null, hash: /\/runs\/([0-9a-f]{40})$/.exec(e.downloadURL || "")?.[1] || null }));
    },
    // the hash of a map's world record's replay, or null: it has none
    async record({ map }) {
      const d = JSON.parse((await local(`/api/surf?share=${encodeURIComponent(map)}&track=wr`)).body.toString()), hash = /\/runs\/([0-9a-f]{40})$/.exec(d.replay || "")?.[1];
      if (!hash && !/^(?:No |Momentum has no)/.test(d.error || "")) throw new Error(d.error || "no answer");
      return hash || null;
    },
    // somebody to chase on a part of a map (src/ahead.js)
    ahead: (what) => ahead({ ...what, me: me.id }, {
      get, replay: { read: (hash) => replays.momentum(hash), parse: parseReplay },
      state: async (map) => (await said(`/api/surf?goals=${encodeURIComponent(map)}`)).goals?.[map]?.pb || null,
      group: (map, g) => said(`/api/surf?share=${encodeURIComponent(map)}&track=main&cmp=${g}`),
    }),
    // my top 10 places and who's right behind (src/ahead.js), kept for ten minutes
    async atRisk({ game, again = false }) {
      if (me.id == null) return { rows: [], failed: 0 };
      const key = `app:risk:${me.id}:${game}`, kept = JSON.parse(store.run([["GET", key]])[0].result || "null");
      if (kept && !again && Date.now() - kept.at < asked10) return { ...kept.d, at: kept.at };
      let d;
      if (game === "ksf") {
        const { maps } = await said("/api/surf?ksf-records="), top = maps.filter((m) => /^rank (?:\d|10)$/.test(m.label || "")), found = [];
        let failed = 0;
        // (a page of ksf's for each: a few at a time)
        await Promise.all(Array.from({ length: 4 }, async () => {
          for (let m; (m = top.pop()); ) {
            const b = await said(`/api/surf?ksf-board=${encodeURIComponent(m.map)}`).catch(() => null);
            if (!b) failed++;
            else if (behindOnKsf(b, m.tier)) found.push(behindOnKsf(b, m.tier));
          }
        }));
        d = { rows: byRisk(found), failed };
      } else {
        // (my ranks are worked out in the background. It goes on here too: the app can have been closed in the middle of it)
        const whole = all.filled;
        all.fill();
        const ranks = () => store.run([["HGETALL", `surf:momentum:${me.id}`]])[0].result || [], maps = [];
        if (!ranks().length) await all.get(new URLSearchParams()).catch(() => null);
        const saved = ranks(), groups = [];
        for (let i = 1; i < saved.length; i += 2) {
          const e = JSON.parse(saved[i]), left = e.name && roomIn(e.rank, e.total);
          if (left) groups.push({ map: e.name, tier: e.tier, status: statusOf(e), rank: e.rank, total: e.total, time: e.time, ...left });
          if (inTop(e) && e.name) maps.push({ id: Number(saved[i - 1]), map: e.name, tier: e.tier });
        }
        const { rows, failed } = await behindMe(maps, { get, me: me.id });
        // (pending: they aren't all in yet, so there can be more places)
        d = { rows: byRisk(rows), failed, groups: byRoom(groups), pending: !whole };
      }
      const at = Date.now();
      if (!d.failed && !d.pending) store.run([["SET", key, JSON.stringify({ at, d })]]);
      return { ...d, at };
    },
    // my times on both games next to each other (src/both.js). game: the one that's to be played. For Momentum it's looked up
    // which place my ksf times would get, on the maps where that's likely to give the most (kept for a day)
    // map: only this one · again: with my times as they are now
    async both({ game, map = null, again = false, sys = "mm" }) {
      if (me.id == null || !me.steam) return { rows: [] };
      // (while my ranks are still being worked out a new answer can take minutes: what's here will do)
      if (!all.filled) again = false;
      const mine = async (q) => {
        const d = JSON.parse((await all.get(new URLSearchParams(q), { here: true })).body.toString());
        if (d.error || d.momentum?.error) throw new Error(d.error || d.momentum.error);
        return d;
      };
      const [there, maps, ksf] = await Promise.all([mine(`all=1${again ? "&again=1" : ""}`), mine("maps=1").catch(() => null), mine(`ksf-records=${again ? "&again=1" : ""}`).catch((err) => {
        // (never played there: nothing to compare)
        if (/played on ksf/.test(err.message)) return null;
        throw err;
      })]);
      if (!ksf) return { rows: [] };
      const rows = pairs(there.momentum.maps, maps?.maps, ksf.maps).filter((r) => map == null || r.map.toLowerCase() === map);
      if (game !== "momentum") return { rows };
      const key = `app:both:${me.id}`, now = Date.now(), kept = Object.fromEntries(Object.entries(JSON.parse(store.run([["GET", key]])[0].result || "{}")).filter(([, x]) => now - x.at < 24 * HOUR));
      const worth = (r) => {
        const { rank, total } = roughPlace(r);
        return pointsAt(rank, total, sys, r) - (r.on.momentum == null || r.rank == null ? 0 : pointsAt(r.rank, r.total, sys, r));
      };
      const wanted = rows.filter((r) => r.id != null && betterOn(r, "ksf")).sort((a, b) => worth(b) - worth(a)), keyOf = (r) => `${r.id}:${aim(r, "ksf").toFixed(3)}:${r.on.momentum}`;
      const board = (r, more) => get(`https://api.momentum-mod.org/v1/maps/${r.id}/leaderboard?gamemode=1&trackType=0&trackNum=1&style=0&${more}`);
      // (again when my own rank there isn't known: it can be, the next time)
      const knows = (r) => kept[keyOf(r)] && (r.on.momentum == null || (r.rank ?? kept[keyOf(r)].mine) != null);
      await Promise.all(wanted.filter((r) => !knows(r)).slice(0, LOOKED).map(async (r) => {
        const page = async (n) => {
          const d = await board(r, `take=100&skip=${n * 100}`);
          return { total: d.totalCount || 0, times: (d.data || []).map((e) => e.time) };
        };
        const [would, own] = await Promise.all([placeFor(aim(r, "ksf"), page), r.on.momentum != null && r.rank == null ? board(r, `userIDs=${me.id}`) : null]);
        kept[keyOf(r)] = { at: now, ...would, mine: own?.data?.[0]?.rank ?? null };
      }).map((p) => p.catch((err) => console.error("couldn't look up a place:", err.message))));
      store.run([["SET", key, JSON.stringify(kept)]]);
      for (const r of wanted) {
        const x = kept[keyOf(r)];
        if (x && !alike(x.wr, r.wr)) continue; // (not the same map after all)
        // (with mine on it there's one more on the leaderboard)
        r.would = x ? { rank: x.rank, total: x.total + (r.on.momentum == null ? 1 : 0) } : { ...roughPlace(r), about: true };
        if (x && r.on.momentum != null) Object.assign(r, { rank: r.rank ?? x.mine, total: r.total ?? x.total });
      }
      return { rows, finish: ksf.finish };
    },
    // the times at these places: [{ id: a map's, rank }] → the times that are in, in a few seconds (src/worth.js · src/level-page.js)
    timesAt: ({ asks }) => worth.timesAt(asks),
    // the records on these maps now → { momentum: { map: { time, user, name } }, ksf: { map: { time } } }, null where the map isn't there or couldn't be asked
    recordsOn: ({ soon = false, ...maps }) => (soon ? (does) => does() : (does) => background.run(true, does))(() => recordsOn(maps, { get, idOf: mapIds(), ids: watched, ksfMaps: async () => {
      const res = await out(KSF_MAPS, { headers: { RSC: "1" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`ksf.surf answered ${res.status}`);
      return res.text();
    } })),
    // the place a time would get on a map (null: the map isn't on Momentum) · src/worth.js
    async place({ map, secs }) {
      const id = await mapIds()(map);
      if (id == null) return { momentum: null };
      const d = await worth.place(id, secs);
      // (points can go by its tier, and by whether it's a ranked one)
      return { momentum: { ...d, ...about(await mapList(), (m) => m.id === id) } };
    },
    // the time I'd likely get on a map (src/predict.js) → { time, from, to, rank, total, n, tiers } from how I usually place, null
    // when that can't be said · stages: a run with my stage pbs · board: { total, wr, half: the times a quarter, half and three quarters down }
    async predict({ map }) {
      const id = me.id == null ? null : await mapIds()(map);
      if (id == null) return { none: true };
      const mine = async (q) => JSON.parse((await all.get(new URLSearchParams(q), { here: true })).body.toString());
      const [board, own, about, best] = await Promise.all([
        worth.board(id), worth.mine(id), get(`https://api.momentum-mod.org/v1/maps/${id}?expand=leaderboards`), get(`https://api.momentum-mod.org/v1/runs?userID=${me.id}&mapID=${id}&isPB=true&gamemode=1&style=0&take=100`),
      ]);
      // (all my pbs only when there are enough places to compare them with: the first time, reading them can take a minute)
      const enough = levelAt(1, board.total) != null, [every, list, runs] = enough ? await Promise.all([mine("all=1"), mine("maps=1").then((d) => d.maps, () => null), Promise.race([jobs.history(), new Promise((r) => setTimeout(r, 4000, []))]).catch(() => [])]) : [null, null, []];
      const tracks = (about.leaderboards || []).filter((l) => l.gamemode === 1 && !l.style), tier = tracks.find((l) => l.trackType === 0)?.tier ?? list?.find((m) => m.id === id)?.tier ?? null;
      const stages = wholeRun(tracks.filter((l) => l.trackType === 1).length, (best.data || []).filter((r) => r.trackType === 1), runs, board.wr);
      const u = enough ? usualHere(levels(every.momentum?.maps || [], list).filter((r) => r.id !== id), tier) : null;
      const half = board.total ? await Promise.all(quarters(board.total).map((r) => worth.timeAt(id, r))) : [], out = { board: { ...board, half }, mine: own, tier, stages };
      if (!u) return out;
      const ranks = [u.level, u.good, u.bad].map((l) => rankAt(l, board.total)), [time, from, to] = await Promise.all(ranks.map((r) => worth.timeAt(id, r)));
      return time == null ? out : { ...out, likely: { time, from, to, rank: ranks[0], n: u.n, tiers: u.tiers } };
    },
    // the same for my best possible times, kept for a day, in the background: there can be many. maps: [{ map, secs, pb: my best run's time }]
    worth: ({ maps }) => background.run(true, async () => {
      const [places, list] = await Promise.all([forMaps("worth", maps, 24 * HOUR, (m) => `${m.secs}:${m.pb}`, (id, m) => worth.place(id, m.secs)), mapList()]);
      return Object.fromEntries(Object.entries(places).map(([map, d]) => [map, d && { ...d, ...about(list, (m) => m.map.toLowerCase() === map.toLowerCase()) }]));
    }),
    // how fast each map's record left the start, kept for a week
    recordStarts: ({ maps }) => background.run(true, () => forMaps("starts", maps.map((map) => ({ map })), 7 * 24 * HOUR, () => "", async (id) => {
      const d = await recordStart(id, { get, fetch: out, parse: parseReplay });
      return d && { ...d, mine: d.user === me.id };
    })),
    // a replay known only by its hash → the map it's on
    async lookup({ hash }) {
      const run = parseReplay(await replays.momentum(hash));
      return { hash, map: run.map.toLowerCase(), player: run.player || "", time: run.time };
    },
  };
  handle = async ({ job, url, method, headers, body, quiet, here, soon, patient }) => {
    if (job) return jobs[job](body || {});
    const u = new URL(url), q = u.searchParams;
    const run = /^\/surf-runs\/(?:copy\/)?([0-9a-f]{40})\.mtv$/.exec(u.pathname), rec = /^\/surf-runs\/ksf\/(\w{1,12})\/([\w.-]{1,120}\.rec)$/.exec(u.pathname);
    if (run || rec) {
      try {
        const buf = run ? await replays.momentum(run[1]) : await replays.ksf(rec[1], rec[2]);
        return { status: 200, headers: { "content-type": "application/octet-stream", "cache-control": "no-store" }, body: buf };
      } catch (err) {
        return json(err.status || 502, { error: String(err.message || err).slice(0, 200) });
      }
    }
    // a problem report from the replay viewer goes to the site's owner
    if (method !== "GET" && method !== "HEAD") return passOn(await site(u.pathname + u.search, { method, headers: { "content-type": headers["content-type"] || "application/json" }, body }));
    if (["replay", "file", "proxy"].some((k) => q.has(k))) {
      if (q.has("replay") && !HASH.test(q.get("replay"))) return json(200, { error: "bad replay" });
      const a = await local(u.pathname + u.search, { headers: {} });
      return { ...a, headers: { ...a.headers, "cache-control": "no-store" } };
    }
    return quiet ? background.run(true, () => all.get(q, { here })) : all.get(q, { soon, patient });
  };
}

process.parentPort.on("message", async ({ data: { id, ...req } }) => {
  // (src/backend.js: can it be let go?)
  if (req.idle) return process.parentPort.postMessage({ id, result: !asked && !working() });
  try {
    // (what went wrong on the way comes along with an answer that's an error: src/main.js answer)
    const wrong = new Set(), result = await troubles.run(wrong, () => asking.run(new Map(), () => handle(req)));
    process.parentPort.postMessage({ id, result: wrong.size && result?.body ? { ...result, wrong: [...wrong].slice(0, 5) } : result });
  } catch (err) {
    process.parentPort.postMessage({ id, error: String(err?.message || err).slice(0, 300) });
  }
});
process.parentPort.postMessage({ ready: true });
