// /api/surf's answers: worked out on this computer by the site's own code, kept, and shown again while they're
// recent. The site costs its owner server time, so it's only asked for what can't be had here:
//   - when something fails here (Momentum or ksf not answering; not when their answer is "there's no such thing"), or
//     when it has never been here before and still isn't after FIRST_MS;
//   - my points history: it saves the totals every hour, the app only while it's open. Asked for once an hour;
//   - my play time, when Steam doesn't say it (a profile only shows the three games played last): the site has it from
//     when it did;
//   - my ranks the first time, until the app has worked out more of them than the site has (as many at a time as
//     Momentum gives out).
// For anyone but the site owner, "mine" on the site is another person: never asked. Their ranks come from the site's
// "find your stats" at first (standIn), like the owner's from the site's own page.
// Nobody has to say who they are: without a "me", what's about me says how to, and maps come without anyone's runs.
// With neither (no connection), the last answer is shown however old it is.
import { gunzipSync, gzipSync } from "node:zlib";

const LISTED = ["ksf-replay", "share", "boards", "board", "mappage", "maps", "run", "completion", "recommend", "recent", "ksf", "ksf-board", "ksf-parses",
  "ksf-records", "ksf-zones", "ksf-maps", "closecalls", "goals", "compare", "runs", "groups"];
// my own page: nothing named, or only all / step
export const isBase = (q) => !LISTED.some((k) => q.has(k));
// whether the answer depends on who "me" is
export function isMine(q) {
  if (isBase(q)) return true;
  if (q.has("share")) return q.has("cmp") ? ["pb", "times"].includes(q.get("cmp")) : !q.get("user") && !/(?:^|_)wr$/.test(q.get("track") || "pb");
  if (q.has("compare")) return !q.get("with") && q.get("solo") !== "1" && q.get("all") !== "1" && q.get("step") !== "1";
  for (const k of ["recommend", "completion", "ksf-parses", "ksf-records", "ksf-zones"]) if (q.has(k)) return !q.get(k).trim();
  if (q.has("ksf-maps")) return q.get("ksf-maps") === "all";
  if (q.has("ksf")) return q.get("vs") === "1";
  if (q.has("mappage")) return !q.get("player");
  if (q.has("recent")) return !q.get("vs");
  if (q.has("closecalls") || q.has("goals") || q.has("runs")) return !q.get("user");
  return q.has("maps");
}
// whether a run of mine on that map changes the answer (ksf's half of things has nothing to do with it)
export function isAfter(q, map) {
  if (!isMine(q) || [...q.keys()].some((k) => k.startsWith("ksf"))) return false;
  const on = ["mappage", "runs", "share", "goals"].map((k) => q.get(k)).find(Boolean);
  return !on || on.toLowerCase() === map;
}
// the same question whatever the order it's asked in, without the parts that only get past a shared copy
export function answerKey(q) {
  const p = [...q].filter(([k]) => !["t", "fresh", "retry", "v", "now", "again"].includes(k)).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : 1));
  return `/api/surf?${new URLSearchParams(p)}`;
}
const SLOW_MS = 4000; // then the last answer is shown, if there is one
const PATIENT_MS = 90000; // the same when the last answer is on screen already
const FIRST_MS = 45000; // and without one the site is asked too (comparing two players can take half of that the first time)
const PLAYER_MS = 12000; // the same for one player's stats, a map's page and its group times, which take a few seconds unless Momentum's minute is used up (and after "reload")
const LATE_MS = 120000; // how long Momentum may take to have a run the game has just saved
const SITE_MS = 3600000; // it saves my points once an hour
// an answer that stays the same whoever is asked, the site too: no such map, no pb on it, …
const FINAL = /^(?:Bad |No (?!Momentum Mod account)|That |Type |Set |Second player|I don't have|Momentum has no|ksf has no|Couldn't find)|hasn't played on ksf\.$|haven't played|ksf doesn't have/;
const seconds = (cache, name) => Number(new RegExp(`(?:^|[\\s,])${name}=(\\d+)`).exec(cache || "")?.[1] || 0);

export const WHO = "say who you are first: press “my stats” on the left";
// a map or the list of them with nobody's runs on it (the site's copy has its owner's)
export function nobodys(q, data) {
  if (q.has("maps")) return { maps: data.maps.map(({ done, group, ...m }) => m), done: 0, level: 1 };
  if (q.has("ksf-maps")) return { maps: data.maps.map(({ done, mine, ...m }) => m), done: 0 };
  if (!q.has("mappage")) return data;
  return {
    ...data, me: null, runs: { runs: [], tracks: [] }, wr: data.wr && { ...data.wr, mine: false }, top: (data.top || []).map((r) => ({ ...r, mine: false })),
    incomplete: data.total == null,
  };
}

// what the site says about "me" is about its owner: put right for anyone else
export function notOwners(data, me) {
  if (typeof data?.self === "boolean") data.self = me != null && data.user?.id === me;
  if (Array.isArray(data?.rows)) for (const r of data.rows) if (r?.me) r.me = false;
  return data;
}

// the site may be older than the app: it answers a question it doesn't know with its owner's stats, which is no answer
export const isAnswer = (path, data) => {
  if (/[?&]ksf-zones=/.test(path)) return !!data?.maps || Array.isArray(data?.matches);
  if (/[?&]ksf-maps=all\b/.test(path)) return !!data?.maps?.[0]?.map;
  if (/[?&]groups=/.test(path)) return typeof data?.map === "string";
  return !/[?&]ksf-records=/.test(path) || Array.isArray(data?.maps) || Array.isArray(data?.matches);
};

// my own question, for the site, where "mine" is its owner's: the same about me by name (null: it has no such question)
export function namedFor(q, me) {
  const k = ["completion", "recommend"].find((k) => q.has(k));
  if (!k || q.get("step") === "1") return null;
  const p = new URLSearchParams(q);
  p.set(k, me);
  return `/api/surf?${p}`;
}

// both answers know me; the site's points go in when it has the same total (its gains are measured from its
// hourly saves), else its days go under today's own total, and into the gains this computer can only estimate
export function withSitePoints(mine, site) {
  const put = (part) => {
    const a = mine?.[part]?.points, b = site?.[part]?.points;
    if (!a || !b || mine[part].error || site[part].error) return;
    // (the site may be older than the app, without the days)
    if (a.total === b.total && (b.history || !a.history)) {
      // (one it doesn't have yet, or not all of, stays as it is here)
      for (const [sys, own] of Object.entries(a.by || {})) if (b.by && (!b.by[sys] || (b.by[sys].partial && !own.partial))) b.by[sys] = own;
      mine[part].points = b;
    } else {
      const days = (x, y) => (Array.isArray(y?.history) && Array.isArray(x?.history) && x.history.length ? [...y.history.filter(([d]) => d < x.history.at(-1)[0]), x.history.at(-1)] : x?.history);
      // (with its days comes up to when they're estimated)
      const put = (x, y) => {
        if (!x?.history) return;
        x.history = days(x, y);
        if (Array.isArray(y?.history) && "estUntil" in y) x.estUntil = y.estUntil;
        // (a gain that's only estimated here goes by the site's days as well, up to today's own total: what's between the
        // two totals isn't a pb of mine)
        const more = x.total - y?.total;
        if (Array.isArray(y?.history) && Number.isFinite(more)) for (const [name, g] of Object.entries(x.gained || {})) {
          const theirs = y.gained?.[name];
          if (g?.estimate && theirs?.points != null) x.gained[name] = { ...theirs, points: theirs.points + more, ...(theirs.others != null && { others: theirs.others + more }) };
        }
      };
      put(a, b);
      for (const sys of Object.keys(a.by || {})) put(a.by[sys], b.by?.[sys]);
    }
  };
  put("momentum");
  put("ksf");
  return mine;
}

// my play time as the site last saw it on Steam ({ hours, achievements, lastPlayed }), under stats without one
export const steamOf = (data) => {
  const s = data?.momentum?.stats;
  return s?.playtimeHours == null ? null : { hours: s.playtimeHours, achievements: s.achievements ?? null, lastPlayed: s.lastPlayed ?? null };
};
export function withSteam(data, steam) {
  const s = data?.momentum?.stats;
  if (!s || !steam || s.playtimeHours != null) return data;
  s.playtimeHours = steam.hours;
  s.achievements ??= steam.achievements;
  s.lastPlayed = Math.max(s.lastPlayed || 0, steam.lastPlayed || 0) || null;
  return data;
}

// store: src/store.js · local(path): the site's code here → { status, headers, body } · quiet(path): the same with
// nobody waiting for it · soon(path): the same for my first ranks, which are waited for · site(path): the same from the
// site · standIn(path): my stats from the site, while the ranks aren't in · owner: whether "me" is the site owner ·
// me: my Momentum ID (or null) · check(q, data): the last look at a good answer, wherever it came from (src/beta.js) →
// what's kept and shown
export function answers({ store, local, quiet = local, soon = local, site, standIn = site, owner = false, me = null, check = null, now = Date.now, wait = (ms) => new Promise((r) => setTimeout(r, ms).unref?.()) }) {
  const busy = new Map();
  // "reload" pressed: answers from before then are asked for again (kept: this process can be let go in between)
  const renewedKey = "app:renewed";
  let renewed = Number(store.run([["GET", renewedKey]])[0].result) || 0;
  // runs the game saved here: map → when. What was looked up before then is old
  const ranKey = "app:ran", RAN_MS = 86400000;
  let runs = JSON.parse(store.run([["GET", ranKey]])[0].result || "{}");
  const outrun = (q, row) => Object.entries(runs).some(([map, at]) => row.at < at + LATE_MS && isAfter(q, map));
  const filledKey = `app:filled:${me}`;
  let filled = me != null && store.run([["GET", filledKey]])[0].result === "1";
  // my play time: what the site said last is kept, and asked for again once a day (there: the site's stats, when they're
  // here already). The stats don't wait long for it
  const steamKey = `app:steam:${me}`;
  async function steamToo(a, there = null) {
    if (!a.ok || !a.data.momentum?.stats || a.data.momentum.stats.playtimeHours != null) return a;
    let kept = JSON.parse(store.run([["GET", steamKey]])[0].result || "null");
    if (there || !kept || now() - kept.at > 86400000) {
      const site = there || (await Promise.race([siteBase(), wait(SLOW_MS)]));
      // (when it has none either, that's kept as well: not asked again until tomorrow)
      if (site?.ok) store.run([["SET", steamKey, JSON.stringify((kept = { ...(steamOf(site.data) || kept), at: now() }))]]);
    }
    if (kept?.hours != null) withSteam(a.data, kept);
    return a;
  }

  const read = (a) => {
    let data = null;
    try {
      data = JSON.parse(a.body);
    } catch {}
    const none = !data || typeof data !== "object";
    // (stats come in up to two halves, ksf's and Momentum's: failed when every half there is did)
    const halves = none ? [] : ["ksf", "momentum"].filter((k) => k in data);
    const failed = halves.length > 0 && halves.every((k) => !data[k] || data[k].error);
    return { ...a, data, ok: a.status < 400 && !none && !data.error && !failed };
  };
  const ask = async (from, path) => {
    try {
      const a = read(await from(path));
      return { ...a, ok: a.ok && isAnswer(path, a.data) };
    } catch (err) {
      const data = { error: String(err?.message || err).slice(0, 200) };
      return { status: 502, headers: {}, data, body: Buffer.from(JSON.stringify(data)), ok: false };
    }
  };
  // the site's copy of my stats, asked for at most every 5 minutes while my ranks aren't in, then every hour (kept: this
  // process is let go in between)
  let siteMine = null, siteHas = null; // siteHas: the last one of those that came
  const siteKey = `app:site:${me}`;
  const siteBase = async () => {
    if (filled && !siteMine) {
      const row = store.answer(siteKey);
      if (row) siteMine = { at: row.at, answer: Promise.resolve(read({ status: 200, headers: {}, body: gunzipSync(row.body) })) };
    }
    if (!siteMine || now() - siteMine.at > (filled ? SITE_MS : 300000)) {
      const at = now();
      siteMine = { at, answer: ask(standIn, "/api/surf").then((a) => {
        if (a.ok) store.saveAnswer(siteKey, { at, fresh: SITE_MS / 1000, stale: 0, body: gzipSync(a.body, { level: 1 }) });
        return a;
      }) };
    }
    const mine = siteMine, a = await mine.answer;
    if (!a.ok && siteMine === mine) siteMine = null;
    if (a.ok) siteHas = a;
    // (it's changed by whoever gets it: a copy each)
    return a.ok ? { ...a, data: structuredClone(a.data) } : a;
  };

  // nobody said who they are
  const told = (data) => ({ status: 200, headers: { "cache-control": "no-store" }, data, ok: true });
  const cleaned = (q) => (a) => {
    if (!a.ok) return a;
    const data = nobodys(q, a.data);
    return { ...a, data, headers: { ...a.headers, "cache-control": data.incomplete ? "no-store" : `public, s-maxage=${q.has("maps") || q.has("ksf-maps") ? 1800 : 300}, stale-while-revalidate=86400` } };
  };

  // here: only what this computer can work out, never the site (src/alerts.js and src/following.js, with nobody waiting)
  // had: there's an older answer to show meanwhile
  async function work(asked, here = false, had = false) {
    const q = new URLSearchParams(asked);
    q.delete("now");
    q.delete("again");
    const path = `/api/surf?${q}`, base = isBase(q), mine = isMine(q);
    if (mine && me == null) {
      // (/surf still has ksf's tools under it)
      if (base) return told({ ksf: { error: WHO } });
      if (q.has("maps") || q.has("mappage") || q.has("ksf-maps")) return either(path, had, cleaned(q));
      return q.has("recent") ? ask(local, path) : told({ error: WHO });
    }
    if (here) return ask(local, path);
    if (base && q.get("all") !== "1") {
      const theirs = (a) => (q.get("step") === "1" ? { ...a, data: { momentum: a.data.momentum } } : a);
      if (!filled) {
        fill();
        const step = q.get("step") === "1", a = step && further(siteHas) ? siteHas : await siteBase();
        // (more of my ranks are in here than there: these, with the site's half of ksf's)
        if (further(a)) {
          const data = { ...(a?.data && !step && { ksf: a.data.ksf }), momentum: soFar };
          if (a?.ok && steamOf(a.data)) withSteam(data, steamOf(a.data));
          if (step || a?.ok) return { status: 200, headers: { "cache-control": "public, s-maxage=5" }, data, ok: true };
        }
        return a.ok ? theirs(a) : ask(local, path);
      }
      // (slow here, with nothing older to show: the site's copy, so the page isn't empty until Momentum's minute is over.
      // What's read here is kept for the next time)
      const mine = ask(local, path), slow = !had && q.get("step") !== "1" && (await Promise.race([mine.then(() => false), wait(PLAYER_MS).then(() => true)]));
      if (slow) {
        const a = await Promise.race([mine.then(() => null), siteBase()]);
        if (a?.ok) return { ...theirs(a), headers: { "cache-control": "public, s-maxage=15" } };
      }
      if (!owner) return steamToo(await mine);
      const [here, there] = await Promise.all([mine, siteBase()]);
      await steamToo(here, there);
      if (!there.ok) return here;
      if (!here.ok) return theirs(there);
      // (one of the two halves didn't load here, like ksf asking for a browser check: the site's)
      for (const part of ["ksf", "momentum"]) if (here.data[part]?.error && there.data[part] && !there.data[part].error) here.data[part] = there.data[part];
      return { ...here, data: withSitePoints(here.data, there.data) };
    }
    if (base) fill();
    // (my ranks aren't all in yet: the site has them. ksf's need no working out)
    // (a map's page and my runs on it don't go by them: the site's copy could be from before my last run)
    if (mine && owner && !filled && !q.has("mappage") && !q.has("runs") && ![...q.keys()].some((k) => k.startsWith("ksf"))) {
      // (a site that doesn't say anything isn't waited for: it's worked out here meanwhile, and the first good answer wins)
      const there = ask(site, path), a = await Promise.race([there, wait(PLAYER_MS)]);
      if (a) return a.ok ? a : ask(local, path);
      const here = ask(local, path);
      return Promise.race([here.then((x) => (x.ok ? x : there)), there.then((x) => (x.ok ? x : here))]);
    }
    if (!mine || owner) return either(path, had);
    const named = namedFor(q, me);
    return named ? either(path, had, undefined, named) : ask(local, path);
  }
  // here, and only when that fails from the site. (Something big that was never here before, like the list of every map:
  // the site is asked as well after a while, and the first good answer wins. What was read here is kept for the next time)
  async function either(path, had, as = (a) => a, sitePath = path) {
    const here = ask(local, path).then(as);
    const quick = (/[?&]compare=/.test(path) && /[?&]solo=1\b/.test(path)) || /[?&](?:mappage|groups)=/.test(path);
    const first = await (had ? here : Promise.race([here, wait(quick ? PLAYER_MS : FIRST_MS)]));
    if (first?.ok || FINAL.test(first?.data?.error || "")) return first;
    const there = ask(site, sitePath).then((a) => (owner ? a : { ...a, data: notOwners(a.data, me) })).then(as);
    const a = await Promise.race([here.then((a) => (a.ok ? a : there)), there.then((a) => (a.ok ? a : here))]);
    return a.ok ? a : here;
  }

  // my ranks, worked out a batch at a time until they're all in (the page does it too, but only while it's open)
  let filling = null, soFar = null; // soFar: Momentum's half of my stats, with the ranks that are in by now
  // whether that has more of them than this answer of the site's
  const further = (a) => !!soFar && (soFar.bestFrom || 0) > (a?.ok && !a.data.momentum?.error ? a.data.momentum?.bestFrom || 0 : 0);
  function fill() {
    if (filled || filling || me == null) return filling;
    filling = (async () => {
      for (let errors = 0, i = 0; errors < 8 && i < 2000; i++) {
        // (the ranks are what the page is waiting for. The stage and bonus records after them only change ksf v2's points a bit)
        const began = now(), was = soFar, m = (await ask(filled || (was && !(was.pending > 0)) ? quiet : soon, "/api/surf?step=1")).data?.momentum;
        if (m && !m.error) soFar = m;
        if (!m || m.error) errors++;
        else if (!(m.pending > 0 || m.wrPending > 0)) {
          // (my places on stages and bonuses are for momentum v2 only: nothing waits for them, but they're looked up as well)
          if (!filled) store.run([["SET", filledKey, "1"]]);
          filled = true;
          if (!(m.placesPending > 0)) return;
        }
        // (nothing new: Momentum's minute is used up)
        const more = m && (!was || m.bestFrom !== was.bestFrom || m.pending !== was.pending || m.wrPending !== was.wrPending || m.placesPending !== was.placesPending);
        await wait(!m || m.error ? 30000 : more ? Math.max(500, 4500 - (now() - began)) : 10000);
      }
    })().finally(() => (filling = null));
    return filling;
  }

  function renew(key, q, here = false) {
    const as = here ? `${key} here` : key;
    if (!busy.has(as)) {
      const job = work(q, here, !!store.answer(key)).then(async (a) => (a.ok && check ? { ...a, data: await check(q, a.data) } : a)).then((a) => {
        const cache = a.headers["cache-control"], body = Buffer.from(JSON.stringify(a.data));
        const fresh = seconds(cache, "s-maxage") || seconds(cache, "max-age");
        // (my stats without the site's part of them, its points history, aren't kept in place of the ones with it)
        if (a.ok && !/no-store/.test(cache || "") && !(here && isBase(q))) store.saveAnswer(key, { at: now(), fresh, stale: seconds(cache, "stale-while-revalidate"), body: gzipSync(body, { level: 1 }) });
        return { ok: a.ok, status: a.status, body };
      });
      busy.set(as, job.finally(() => busy.delete(as)));
    }
    return busy.get(as);
  }
  const reply = (a, age = 0, extra = {}) => ({ status: a.status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", age: String(Math.floor(age)), ...extra }, body: a.body });
  const savedReply = (row, age, extra) => reply({ status: 200, body: gunzipSync(row.body) }, age, extra);

  return {
    // → { status, headers, body }
    // for my stats' own page, which shows what's kept and asks again by itself a bit later. soon: the first time it asks ·
    // patient: when it asks again, with the old one on screen already
    async get(q, { here = false, soon = false, patient = false } = {}) {
      const key = answerKey(q);
      // (the next batch of ranks: never an old answer)
      if (q.get("step") === "1") return reply(await renew(key, q, here));
      const row = store.answer(key), age = row ? Math.max(0, (now() - row.at) / 1000) : Infinity;
      // (again: somebody asked for a new one, so not even one from just now)
      const again = q.has("again"), ran = !!row && outrun(q, row);
      if (row && row.at >= renewed && !again) {
        if (age < row.fresh && !ran) return savedReply(row, age);
        // (now: src/following.js looks for something new, so an old answer is no use while there's a connection)
        // (nor is a map's page, with my pb on it: that's a few questions)
        if (age < row.fresh + row.stale && !ran && !q.has("now") && !q.has("mappage")) {
          renew(key, q, here).catch(() => {});
          return savedReply(row, age);
        }
        // (too old for that: a new one takes longer than SLOW_MS nearly always, and then it's this one that's shown after all)
        if (soon && row.stale > 0) {
          renew(key, q, here).catch(() => {});
          return savedReply(row, age, { "x-surf-saved": String(row.at) });
        }
      }
      // (slow: the old one now, and the new one the next time. After "reload", which is for the newest,
      // that waits longer for it, but not for minutes)
      const job = renew(key, q, here), old = row && !q.has("now") && !again;
      const a = await (old ? Promise.race([job, wait(patient ? PATIENT_MS : row.at >= renewed && !ran ? SLOW_MS : PLAYER_MS)]) : job);
      if (!a) job.catch(() => {});
      if (a?.ok || !row) return reply(a);
      return savedReply(row, age, { "x-surf-saved": String(row.at) });
    },
    // the game saved a run of mine on it
    ran(map) {
      runs = Object.fromEntries([...Object.entries(runs).filter(([, at]) => now() - at < RAN_MS), [String(map).toLowerCase(), now()]]);
      store.run([["SET", ranKey, JSON.stringify(runs)]]);
    },
    renewAll() {
      renewed = now();
      store.run([["SET", renewedKey, String(renewed)]]);
      siteMine = null;
    },
    fill,
    get filled() {
      return filled;
    },
    // at something, whether anybody waits for it or not
    get working() {
      return !!filling || busy.size > 0;
    },
  };
}
