// Momentum's API answers 20 requests a second and 200 a minute, counted for each kind of question by itself
// (/maps, /maps/5, /maps/5/leaderboard…). So everything the app asks it goes through here: what's on screen first,
// and work nobody is waiting for (background.run) only while enough of the minute is left. A page that asks a lot at once
// (call.run: my stats, for every map I've played) leaves some of it too, or the next thing that's clicked would wait for the
// minute to end. What the site's code marks with fetch's own priority: "low" goes last: a player's beta maps can be a hundred
// questions. It leaves over half of the minute, and then goes on slowly while what a page asks for still has room. (Momentum
// has a few counters that don't agree, and the lowest is believed: only waiting for a minute with enough left, it would
// hardly get anywhere.) Except while somebody waits for all of it, like a backup of my stats (hurry): then it only goes after
// the rest. A "too many requests" waits as long as it says and is asked again. So is, once, what somebody waits
// for when the connection broke off or nothing came back.
// Those counters are its servers', each with one of its own: one says "none left, 45 seconds" while the next one has nearly
// all of them. So once the minute seems used up, what's on screen still goes out, one at a time, to whichever server gets
// it. When that's refused too the next one waits a bit longer, up to TRY_MOST.
import { AsyncLocalStorage } from "node:async_hooks";

export const background = new AsyncLocalStorage();
export const call = new AsyncLocalStorage(); // a Map: how much one thing the app was asked for has asked Momentum so far
export const API = /^https:\/\/api\.momentum-mod\.org\//;
const MINUTE = 200, KEEP = 70, HALF = 110, ROOM = 30, SLOWLY = 600, FEW = 20, SECOND = 16, AT_ONCE = 10, TRIES = 5, TIMEOUT = 15000, TRY = 400, TRY_MOST = 5000;

// which kind of question: the address without its ids and names
export function kind(url) {
  const [, version, ...parts] = new URL(url).pathname.split("/");
  return [version, ...parts.map((p, i) => (i % 2 ? "*" : p))].join("/");
}

export function gate(fetch, { now = Date.now, later = (fn, ms) => setTimeout(fn, ms) } = {}) {
  const kinds = new Map(); // kind → { front, many, back, low: waiting, left: of this minute, resets: when it ends, lowAt: when the last low one went out,
  // trying: one is out with the minute used up, tryAt: when the next one may, tryWait: how long after a refusal }
  let active = 0, timer = null, wakes = 0, hurried = 0;
  let recent = []; // when the last second's requests went out

  function wake(at) {
    if (timer && wakes <= at) return;
    clearTimeout(timer);
    wakes = at;
    timer = later(() => ((timer = null), pump()), Math.max(5, at - now()));
  }
  function pump() {
    for (;;) {
      if (active >= AT_ONCE) return; // (the next one that's done calls this again)
      const t = now();
      recent = recent.filter((r) => t - r < 1000);
      let next = null, soonest = Infinity;
      for (const k of kinds.values()) {
        if (t >= k.resets) [k.left, k.resets, k.tryAt, k.tryWait] = [MINUTE, Infinity, 0, 0];
        const slowly = t - k.lowAt >= SLOWLY, lines = [[k.front, 0], [k.many, ROOM], [k.back, KEEP], [k.low, hurried ? ROOM : slowly ? KEEP : HALF]];
        if (!lines.some(([line]) => line.length)) continue;
        const first = lines.findIndex(([line, keep]) => line.length && k.left > keep);
        if (first < 0) {
          soonest = Math.min(soonest, !hurried && k.low.length && k.left > KEEP ? k.lowAt + SLOWLY : k.resets);
          if (!k.front.length || k.trying) continue;
          if (t < k.tryAt) soonest = Math.min(soonest, k.tryAt);
          else next ??= { k, first: lines.length, from: k.front, trying: true };
        } else if (!next || first < next.first) next = { k, first, from: lines[first][0] };
      }
      if (!next) return void (soonest < Infinity && wake(soonest));
      if (recent.length >= SECOND) return wake(recent[0] + 1000);
      send(next.k, next.from.shift(), next.trying);
    }
  }
  const number = (res, name) => {
    const v = res.headers.get(name);
    return v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null;
  };
  // what Momentum itself counts (another program here, or another process of the app, may be asking it too)
  function learn(k, res) {
    const has = number(res, "x-ratelimit-remaining-long"), secs = number(res, "x-ratelimit-reset-long");
    if (has == null || secs == null) return;
    k.left = Math.min(k.left, has);
    k.resets = Math.min(k.resets, now() + secs * 1000 + 500);
  }
  // (refused: how long until one is tried again)
  const refused = (k) => {
    k.tryWait = Math.min(TRY_MOST, k.tryWait * 1.5 || TRY);
    k.tryAt = now() + k.tryWait;
  };
  async function send(k, job, trying = false) {
    active++;
    if (trying) k.trying = true;
    else k.left--;
    if (job.line === "low") k.lowAt = now();
    // (a minute of our own, until an answer says when Momentum's ends)
    if (k.resets === Infinity) k.resets = now() + 60000 + TIMEOUT;
    recent.push(now());
    try {
      // (the wait above isn't part of the time a request may take: a new limit instead of the caller's)
      const res = await fetch(job.input, { ...job.init, signal: AbortSignal.timeout(TIMEOUT) });
      if (trying) {
        if (res.status === 429) {
          refused(k);
          res.body?.cancel().catch(() => {});
          k.front.unshift(job);
        } else {
          k.tryWait = 0;
          job.resolve(res);
        }
      } else if (res.status === 429 && ++job.tries < TRIES) {
        const secs = number(res, "retry-after-long") ?? number(res, "retry-after-short") ?? number(res, "retry-after") ?? 5;
        [k.left, k.resets] = [0, now() + Math.min(65, secs) * 1000 + 100];
        if (!k.tryWait) refused(k);
        res.body?.cancel().catch(() => {});
        k[job.line].unshift(job);
      } else {
        learn(k, res);
        job.resolve(res);
      }
    } catch (err) {
      if (!job.broke && (job.line === "front" || job.line === "many") && (job.init.method || "GET") === "GET") {
        job.broke = true;
        k[job.line].unshift(job);
      } else job.reject(err);
    } finally {
      active--;
      if (trying) k.trying = false;
      pump();
    }
  }
  const ask = (input, init = {}) =>
    new Promise((resolve, reject) => {
      const { priority, ...rest } = init;
      const name = kind(input?.url || input), asked = call.getStore(), n = (asked?.get(name) || 0) + 1;
      asked?.set(name, n);
      const line = priority === "low" ? "low" : background.getStore() ? "back" : n > FEW ? "many" : "front";
      if (!kinds.has(name)) kinds.set(name, { front: [], many: [], back: [], low: [], lowAt: 0, left: MINUTE, resets: Infinity, trying: false, tryAt: 0, tryWait: 0 });
      const k = kinds.get(name);
      k[line].push({ input, init: rest, resolve, reject, line, tries: 0 });
      pump();
    });
  // what goes last too, for as long as this takes (also what's in line already: somebody waits for it now)
  ask.hurry = async (does) => {
    hurried++;
    try {
      pump();
      return await does();
    } finally {
      hurried--;
    }
  };
  return ask;
}
