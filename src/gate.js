// Momentum's API answers 20 requests a second and 200 a minute, counted for each kind of question by itself
// (/maps, /maps/5, /maps/5/leaderboard…). So everything the app asks it goes through here: what's on screen first,
// and work nobody is waiting for (background.run) only while enough of the minute is left. A "too many requests"
// waits as long as it says and is asked again.
import { AsyncLocalStorage } from "node:async_hooks";

export const background = new AsyncLocalStorage();
export const API = /^https:\/\/api\.momentum-mod\.org\//;
const MINUTE = 200, KEEP = 70, SECOND = 16, AT_ONCE = 10, TRIES = 5, TIMEOUT = 15000;

// which kind of question: the address without its ids and names
export function kind(url) {
  const [, version, ...parts] = new URL(url).pathname.split("/");
  return [version, ...parts.map((p, i) => (i % 2 ? "*" : p))].join("/");
}

export function gate(fetch, { now = Date.now, later = (fn, ms) => setTimeout(fn, ms) } = {}) {
  const kinds = new Map(); // kind → { front, back: waiting, left: of this minute, resets: when it ends, active }
  let active = 0, timer = null, wakes = 0;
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
        if (t >= k.resets) [k.left, k.resets] = [MINUTE, Infinity];
        if (!k.front.length && !k.back.length) continue;
        const from = k.front.length && k.left > 0 ? k.front : k.back.length && k.left > KEEP ? k.back : null;
        if (!from) soonest = Math.min(soonest, k.resets);
        else if (!next || (from === k.front && next.from !== next.k.front)) next = { k, from };
      }
      if (!next) return void (soonest < Infinity && wake(soonest));
      if (recent.length >= SECOND) return wake(recent[0] + 1000);
      send(next.k, next.from.shift());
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
  async function send(k, job) {
    active++;
    k.left--;
    // (a minute of our own, until an answer says when Momentum's ends)
    if (k.resets === Infinity) k.resets = now() + 60000 + TIMEOUT;
    recent.push(now());
    try {
      // (the wait above isn't part of the time a request may take: a new limit instead of the caller's)
      const res = await fetch(job.input, { ...job.init, signal: AbortSignal.timeout(TIMEOUT) });
      if (res.status === 429 && ++job.tries < TRIES) {
        const secs = number(res, "retry-after-long") ?? number(res, "retry-after-short") ?? number(res, "retry-after") ?? 5;
        [k.left, k.resets] = [0, now() + Math.min(65, secs) * 1000 + 100];
        res.body?.cancel().catch(() => {});
        (job.quiet ? k.back : k.front).unshift(job);
      } else {
        learn(k, res);
        job.resolve(res);
      }
    } catch (err) {
      job.reject(err);
    } finally {
      active--;
      pump();
    }
  }
  return (input, init = {}) =>
    new Promise((resolve, reject) => {
      const quiet = !!background.getStore(), name = kind(input?.url || input);
      if (!kinds.has(name)) kinds.set(name, { front: [], back: [], left: MINUTE, resets: Infinity });
      const k = kinds.get(name);
      (quiet ? k.back : k.front).push({ input, init, resolve, reject, quiet, tries: 0 });
      pump();
    });
}
