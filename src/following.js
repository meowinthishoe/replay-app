// The people followed: their new pbs on Momentum Mod and ksf, looked for every ten minutes while the app is open. A
// person is one Steam account, so following them on one of the two follows them on both. The list is in the settings;
// what was found last is only kept here (the answers themselves are kept by src/answers.js, so a start is quick).
import { toKsf } from "../site/public/port/map-names.js";

const EVERY = 10 * 60000, FIRST = 15000, STALE = 5 * 60000, HOUR = 3600000;
export const MAX = 30;
const AT_ONCE = 10; // people in one question about Momentum's pbs (the site's code takes no more)
const SHOWN = 3, KEPT = 20; // rows of each game on a player's card when nothing is new, and at most
export const GAMES = ["momentum", "ksf"];

// a Steam ID as ksf writes it ("STEAM_0:1:23") or any of the 64-bit ones → the 64-bit one, or null
export function steam64(id) {
  const m = /^STEAM_[0-5]:([01]):(\d{1,10})$/i.exec(String(id ?? ""));
  if (m) return String(76561197960265728n + BigInt(m[2]) * 2n + BigInt(m[1]));
  return /^7656\d{13}$/.test(String(id ?? "")) ? String(id) : null;
}
const steam2 = (id) => {
  const n = BigInt(id) - 76561197960265728n;
  return `STEAM_0:${n % 2n}:${n / 2n}`;
};
// "1:23.456" → 83.456
export function secs(time) {
  const p = String(time ?? "").split(":").map(Number);
  return time && p.length <= 3 && p.every((n) => n >= 0) ? p.reduce((a, b) => a * 60 + b, 0) : null;
}
const id = (x) => (Number.isInteger(x) && x >= 0 ? x : null);
const picture = (x) => (typeof x === "string" && /^https:\/\//.test(x) ? x : null);
export const keyOf = (p) => (p.steam ? `s${p.steam}` : `m${p.id}`);
const same = (a, b) => (a.id != null && a.id === b.id) || (a.steam != null && a.steam === b.steam);

// one of ksf's maps as a row like Momentum's (mine: map → my time on it)
function ksfRow(m, images, mine) {
  const rank = /^rank (\d+)$/.exec(m.label || ""), t = secs(m.time), my = mine?.get(m.map);
  return {
    game: "ksf", map: m.map, image: images.get(m.map) || `https://ksf.surf/images/${encodeURIComponent(m.map)}.jpg`, tier: m.tier ?? null, time: m.time, date: m.date,
    rank: m.label === "wr" ? 1 : rank ? Number(rank[1]) : null, group: /^g\d$/.test(m.label || "") ? m.label : null,
    vs: t != null && my ? { time: my.time, diff: Math.round((my.secs - t) * 1000) / 1000 } : null,
  };
}

export class Following {
  // settings: src/settings.js · ask(path, quiet): an answer of /api/surf's · find(typed): "who are you?"'s search
  // ({ me } or { matches } or { error }) · steamOf(id), momentumOf(steam): one of a player's two accounts from the other
  // · changed(): there's something new to show
  constructor({ settings, ask, find, steamOf, momentumOf, changed = () => {}, now = Date.now }) {
    Object.assign(this, { settings, ask, find, steamOf, momentumOf, changed, now });
    this.found = new Map(); // key → { momentum, ksf }: the rows, null (never played it) or { error }
    this.notOn = new Map(); // key → until when ksf isn't asked about them again
    this.looked = new Set(); // whose other account was looked for since the start
    this.at = 0;
    this.busy = null;
    // what counts as new on the page: everything since the app was last open, until it's marked as seen
    this.cut = new Map(this.people.map((p) => [keyOf(p), { ...p.seen }]));
  }
  get people() {
    return this.settings.get("following") || [];
  }
  #save(people) {
    this.settings.set({ following: people });
  }
  #edit(key, changes) {
    this.#save(this.people.map((p) => (keyOf(p) === key ? { ...p, ...changes } : p)));
  }
  start() {
    setTimeout(() => this.check().catch(() => {}), FIRST).unref?.();
    setInterval(() => this.check().catch(() => {}), EVERY).unref?.();
  }

  // ── the list ──
  add(who) {
    const p = { id: id(who.id), steam: steam64(who.steam), name: String(who.alias || who.name || "").slice(0, 64), avatar: picture(who.avatar) };
    if (p.id == null && !p.steam) return { error: "couldn't tell which steam account that is" };
    if (!p.name) p.name = p.steam ? steam2(p.steam) : `player ${p.id}`;
    const there = this.people.find((x) => same(x, p));
    if (there) return { followed: keyOf(there), already: true };
    if (this.people.length >= MAX) return { error: `you follow ${MAX} players already: unfollow someone first` };
    // (new is what's set from now on. Followed on the site's own pages before the app had this: from when that saw last)
    const from = Number.isFinite(who.seen) ? who.seen : this.now(), seen = { momentum: from, ksf: this.now() };
    this.#save([...this.people, { ...p, seen }]);
    this.cut.set(keyOf(p), { ...seen });
    return { followed: keyOf(p) };
  }
  // who: what's typed, or a player on the page ({ id, alias, avatar } on Momentum, { steam, name, avatar } on ksf)
  async follow(who) {
    let r;
    if (typeof who === "string") {
      // (a link to their profile on ksf: the Steam ID in it)
      const typed = who.trim().slice(0, 200), text = /ksf\.surf\/players\/(STEAM_[\d:]+|7656\d{13})/i.exec(typed)?.[1] || typed;
      if (!text) return { error: "put in a steam id, a link to their profile, or their name" };
      const m = await this.find(text).catch(() => ({ error: "couldn't look that up, try again" }));
      if (m.matches) return { matches: m.matches };
      if (m.me) r = m.me;
      else {
        // (somebody who only plays on ksf)
        const k = await this.ask(`/api/surf?ksf=${encodeURIComponent(text)}`).catch(() => null);
        if (!k?.player) return { error: String(m.error).replace(/(hasn't played momentum mod)$/, "$1 or ksf") };
        if (k.self) return { error: "that's you" };
        r = { steam: k.player.steam, alias: k.player.name, avatar: k.player.avatar };
      }
    } else r = who && typeof who === "object" ? { ...who } : {};
    if (id(r.id) != null && !r.steam) r.steam = await this.steamOf(r.id).catch(() => null);
    const me = this.settings.get("me");
    if (me && same(me, { id: id(r.id), steam: steam64(r.steam) })) return { error: "that's you" };
    const added = this.add(r);
    if (added.followed && !added.already) this.check({ again: true }).catch(() => {});
    return added;
  }
  // who: their key, or the player like in follow
  unfollow(who) {
    const them = typeof who === "string" ? null : { id: id(who?.id), steam: steam64(who?.steam) };
    const key = them ? keyOf(this.people.find((p) => same(p, them)) || {}) : who;
    this.#save(this.people.filter((p) => keyOf(p) !== key));
    this.found.delete(key);
    this.cut.delete(key);
    this.changed();
  }
  // the players followed before the app kept the list itself (the site's own, in the page's storage), once
  async import(list) {
    if (this.settings.get("following")) return;
    this.#save([]);
    for (const x of Array.isArray(list) ? list.slice(0, MAX) : []) if (id(x?.id) != null) this.add({ id: x.id, alias: x.alias, avatar: x.avatar, seen: x.seen });
    this.check({ again: true }).catch(() => {});
  }

  // ── looking for new pbs ──
  // again: also when that was just done (somebody was added). quiet: nobody is waiting for it
  check({ again = false, quiet = true } = {}) {
    if (this.busy) return again ? this.busy.then(() => this.check({ quiet })) : this.busy;
    if (!this.people.length) return Promise.resolve();
    this.busy = this.#look(quiet).finally(() => {
      this.busy = null;
      this.at = this.now();
      this.changed();
    });
    this.changed();
    return this.busy;
  }
  // whoever is known by one of their accounts: the other one (the key is the Steam account's, once that's known)
  async #complete() {
    for (const p of this.people) {
      const key = keyOf(p), here = () => this.people.some((x) => keyOf(x) === key);
      if ((p.steam && p.id != null) || this.looked.has(key) || !here()) continue;
      const other = await (p.steam ? this.momentumOf(p.steam) : this.steamOf(p.id)).catch(() => undefined);
      const more = p.steam ? { id: id(other) } : { steam: steam64(other) };
      if (more.id == null && !more.steam) {
        // (not on Momentum: asked again after the next start. No answer: with the next look)
        if (p.steam && other !== undefined) this.looked.add(key);
        continue;
      }
      // (unfollowed meanwhile)
      if (!here()) continue;
      const now = keyOf({ ...p, ...more }), twice = this.people.find((x) => keyOf(x) !== key && same(x, { ...p, ...more }));
      // (followed by each of their accounts, before it was known that they're one player's)
      if (twice) this.unfollow(keyOf(twice));
      this.#edit(key, more);
      if (now !== key) for (const m of [this.cut, this.found]) if (m.has(key)) (m.set(now, m.get(key)), m.delete(key));
    }
  }
  async #look(quiet) {
    await this.#complete();
    const put = (key, game, rows) => {
      // (what's there from last time stays when it couldn't be asked now)
      const was = this.found.get(key) || {};
      if (rows?.error && Array.isArray(was[game])) return;
      this.found.set(key, { ...was, [game]: rows });
      this.changed();
    };
    const people = this.people, onMomentum = people.filter((p) => p.id != null).sort((a, b) => a.id - b.id);
    const momentum = async () => {
      for (let i = 0; i < onMomentum.length; i += AT_ONCE) {
        const some = onMomentum.slice(i, i + AT_ONCE);
        const d = await this.ask(`/api/surf?recent=${some.map((p) => p.id).join(",")}&now=1`, quiet).catch(() => null);
        for (const p of some) {
          const pbs = d?.players?.find((x) => x.id === p.id)?.pbs;
          put(keyOf(p), "momentum", Array.isArray(pbs) ? pbs.map((x) => ({ game: "momentum", map: x.map, image: x.image, tier: x.tier ?? null, time: x.time, date: x.date, rank: x.rank ?? null, total: x.total ?? null, group: null, beta: x.status === "beta", vs: x.vs || null })) : { error: true });
        }
      }
    };
    const ksf = async () => {
      const me = this.settings.get("me"), left = people.filter((p) => p.steam && !(this.notOn.get(keyOf(p)) > this.now()));
      if (!left.length) return;
      const mine = me?.steam ? await this.ask(`/api/surf?ksf=${me.steam}`, quiet).catch(() => null) : null;
      const times = new Map((mine?.maps?.list || []).map((m) => [m.map, { time: m.time, secs: secs(m.time) }]).filter(([, m]) => m.secs != null));
      const next = async () => {
        for (let p; (p = left.shift()); ) {
          const key = keyOf(p), d = await this.ask(`/api/surf?ksf=${p.steam}&now=1`, quiet).catch(() => null);
          if (d?.maps?.list) {
            // (pictures change: ksf's answer has the one they have now)
            if (picture(d.player?.avatar) && d.player.avatar !== p.avatar) this.#edit(key, { avatar: d.player.avatar });
            const images = new Map((d.recent || []).map((r) => [r.map, r.image]));
            put(key, "ksf", d.maps.list.filter((m) => m.date).sort((a, b) => b.date - a.date).slice(0, KEPT).map((m) => ksfRow(m, images, times)));
          } else if (/hasn't played/.test(d?.error || "") && !Array.isArray(this.found.get(key)?.ksf)) {
            this.notOn.set(key, this.now() + HOUR);
            put(key, "ksf", null);
          } else put(key, "ksf", { error: true });
        }
      };
      await Promise.all([next(), next()]);
    };
    await Promise.all([momentum(), ksf()]);
  }

  // ── on one map ── me and the players followed, the fastest first → { rows: [{ name, avatar, time, date, rank, me, … }],
  // without: the names of who hasn't finished it, failed: how many couldn't be asked }
  // times(ids): Momentum's times of these players on it → [{ user, time, rank, date }], or null: it isn't there
  async board(map, game, times) {
    const me = this.settings.get("me"), all = [...(me ? [{ id: me.id, steam: me.steam, name: me.alias, avatar: me.avatar, me: true }] : []), ...this.people.filter((p) => !me || !same(p, me))].filter((p) => (game === "ksf" ? p.steam : p.id != null)), rows = [], without = [];
    const put = (p, r) => (r?.time > 0 ? rows.push({ name: p.name, avatar: p.avatar, me: !!p.me, id: p.id ?? null, steam: p.steam && steam2(p.steam), ...r }) : without.push(p.me ? "you" : p.name));
    let failed = 0;
    if (game === "ksf") {
      const left = [...all], names = [toKsf(map), map].filter(Boolean).map((m) => m.toLowerCase());
      await Promise.all(Array.from({ length: 4 }, async () => {
        for (let p; (p = left.shift()); ) {
          const d = await this.ask(`/api/surf?ksf=${p.steam}`).catch(() => null), m = d?.maps?.list?.find((m) => names.includes(m.map.toLowerCase()));
          if (d?.maps?.list || /played on ksf|hasn't played/.test(d?.error || "")) put(p, m && { time: secs(m.time), date: m.date, rank: m.label === "wr" ? 1 : Number(/^rank (\d+)$/.exec(m.label || "")?.[1]) || null, group: m.label });
          else failed++;
        }
      }));
    } else if (all.length) {
      const found = await times(all.map((p) => p.id));
      if (!found) return { rows: [], without: [], failed: 0, missing: true };
      for (const p of all) put(p, found.find((r) => r.user === p.id));
    }
    return { rows: rows.sort((a, b) => a.time - b.time), without, failed };
  }

  // ── what's shown ──
  rows(p, game) {
    const rows = this.found.get(keyOf(p))?.[game];
    return Array.isArray(rows) ? rows : [];
  }
  // how many pbs haven't been on screen yet (the number in the sidebar)
  get unseen() {
    return this.people.reduce((n, p) => n + GAMES.reduce((k, g) => k + this.rows(p, g).filter((r) => r.date > p.seen[g]).length, 0), 0);
  }
  // they're on screen now. all: "mark as seen", so they don't count as new on the page either
  look({ all = false } = {}) {
    const newest = (p, g) => this.rows(p, g).reduce((t, r) => Math.max(t, r.date || 0), p.seen[g]);
    const people = this.people.map((p) => ({ ...p, seen: Object.fromEntries(GAMES.map((g) => [g, newest(p, g)])) }));
    const changed = people.some((p, i) => GAMES.some((g) => p.seen[g] !== this.people[i].seen[g]));
    if (changed) this.#save(people);
    if (all) this.cut = new Map(people.map((p) => [keyOf(p), { ...p.seen }]));
    if (changed || all) this.changed();
  }
  view() {
    const people = this.people.map((p) => {
      const key = keyOf(p), found = this.found.get(key) || {}, cut = this.cut.get(key) || p.seen;
      const games = GAMES.filter((g) => (g === "ksf" ? p.steam : p.id != null) && found[g] !== null).map((game) => {
        const rows = this.rows(p, game).map((r) => ({ ...r, isNew: r.date > cut[game] })), news = rows.filter((r) => r.isNew).length;
        return { game, news, waiting: found[game] === undefined, failed: !!found[game]?.error, pbs: rows.slice(0, Math.max(news, SHOWN)) };
      });
      return { key, id: p.id, steam: p.steam && steam2(p.steam), name: p.name, avatar: p.avatar, news: games.reduce((n, g) => n + g.news, 0), games };
    });
    const newest = (p) => Math.max(0, ...p.games.map((g) => g.pbs[0]?.date || 0));
    people.sort((a, b) => !!b.news - !!a.news || newest(b) - newest(a));
    return { people, fresh: people.reduce((n, p) => n + p.news, 0), unseen: this.unseen, checking: !!this.busy, list: this.list() };
  }
  // (the page was opened: looked for again unless that was just done)
  refresh() {
    if (this.now() - this.at > STALE) this.check({ quiet: false }).catch(() => {});
  }
  // somebody else uses the app now: how far behind or ahead of "me" isn't the same
  forgetMine() {
    this.at = 0;
    this.found.clear();
    this.check({ again: true }).catch(() => {});
  }
  // for the site's own follow buttons (its list, in the page's storage), and ksf's here
  list() {
    return this.settings.get("following")?.map((p) => ({ id: p.id, steam: p.steam && steam2(p.steam), alias: p.name, avatar: p.avatar, seen: p.seen.momentum })) || null;
  }
}
