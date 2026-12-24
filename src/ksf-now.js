// The second screen's ksf half: the server I'm on and my times on its map, my newest pb, and what this session brought.
// ksf only keeps best times (its replays aren't in the game's folder either), so there's no "last run" like on Momentum.
// Only asked for while somebody looks at the screen: every answer here is of what's known, and looks again when it's old.
import { secs, steam64 } from "./following.js";
import { serversIn } from "./servers.js";
import { isTonight, session } from "./session.js";

const SERVERS = 60000, JOINING = 30000; // ksf's own list is a minute or so old · for discord, while I'm not on one: I could just have joined
const PLAYING = 90000, AWAY = 5 * 60000, NEVER = 3600000; // my times: while I'm on a server, while I'm not, and when I never was
const AGAIN = 10000, STALE = 3600000; // ksf can answer with an older copy of its page, mostly the first time it's asked
const BONUS = 30; // ksf's zones from 31 on are bonuses
export const GAMES = ["auto", "momentum", "ksf"]; // which game the screen is about (the setting "screenGame")

// text: the page serversIn reads · steam: my 64-bit id → the server I'm on, or null
export function whereIs(text, steam, now = Date.now()) {
  for (const part of String(text).split(/(?="serverID":\d)/)) {
    if (![...part.matchAll(/"steamid":"(STEAM_[\d:]+)"/g)].some(([, id]) => steam64(id) === steam)) continue;
    const [s] = serversIn(part, now), count = (k) => Number(new RegExp(`"${k}":(\\d+)`).exec(part)?.[1]) || 0;
    // (joined: when I got on the server, from how long ksf says I've been on it)
    const row = part.match(/\{[^{}]*"steamid":"STEAM_[\d:]+"[^{}]*\}/g)?.find((r) => steam64(/"steamid":"([^"]+)"/.exec(r)[1]) === steam), been = Number(/"timeconnected":(\d+)/.exec(row)?.[1]) || 0;
    if (s) return { ...s, joined: Math.min(now, (count("updated") * 1000 || now) - been * 1000), stages: s.kind === "linear" ? 0 : count("cp_count"), bonuses: count("b_count"), until: s.left == null ? null : now + s.left * 1000 };
  }
  return null;
}

// what the site's code says about my times (?ksf=<me> and ?ksf-zones=) → [{ map, track, time, date, wr: how far off, label, runs }], newest first
export function timesOf(maps, zones) {
  const out = (maps || []).map((m) => ({ map: m.map.toLowerCase(), track: "main", time: secs(m.time), date: m.date, wr: m.label === "wr" || m.label === "rank 1" ? 0 : secs(m.wrDiff), label: m.label === "rank 1" ? "wr" : m.label, runs: m.finishes }));
  for (const [map, list] of Object.entries(zones || {})) {
    for (const [zone, time, wr, rank, , date] of list) out.push({ map: map.toLowerCase(), track: zone > BONUS ? `b${zone - BONUS}` : `s${zone}`, time: secs(time), date, wr: rank === 1 ? 0 : secs(wr), label: rank === 1 ? "wr" : rank ? `rank ${rank}` : null, runs: null });
  }
  return out.filter((t) => t.time != null).sort((a, b) => (b.date || 0) - (a.date || 0));
}

export class KsfNow {
  // connect(): the text of ksf's servers page · times(): { maps, zones, stats } or { error } (src/worker.js)
  // changed(): one of them was answered
  constructor({ settings, connect, times, changed = () => {}, now = Date.now }) {
    Object.assign(this, { settings, connect, times, changed, now });
    this.#forget(null);
  }
  #forget(steam) {
    Object.assign(this, { steam, on: null, seen: 0, list: null, stats: null, error: null, reads: 0, checked: false, was: new Map(), looked: { servers: 0, times: 0 }, busy: {} });
  }
  // asks again when it's time, with nobody waiting for it
  #look(what, every, read) {
    if (this.busy[what] || this.now() - this.looked[what] < every) return;
    this.looked[what] = this.now();
    // (somebody else is "me" by the time it's answered: not theirs)
    const { steam } = this, { busy } = this;
    busy[what] = read(steam).catch((err) => steam === this.steam && what === "times" && (this.error = String(err?.message || err))).finally(() => ((busy[what] = null), this.changed()));
  }
  async #servers(steam) {
    const on = whereIs(await this.connect(), steam, this.now());
    if (steam !== this.steam) return;
    // (just joined, or just left: something may be new)
    if (on?.map !== this.on?.map) this.looked.times = Math.min(this.looked.times, this.now() - PLAYING);
    // (the same server: worked out again it'd be a few seconds off every time)
    if (on && on.address === this.on?.address) on.joined = this.on.joined;
    Object.assign(this, { on, checked: true });
    if (on) this.seen = this.now();
  }
  async #times(steam) {
    const d = await this.times();
    if (steam !== this.steam) return;
    if (d.error) throw new Error(d.error);
    const key = (t) => `${t.map} ${t.track}`, times = new Map(timesOf(d.maps, d.zones).map((t) => [key(t), t]));
    for (const t of this.list || []) {
      const got = times.get(key(t)), half = t.track === "main" ? d.maps : d.zones;
      // (a half that couldn't be read this time stays as it was, and so does a new pb that an older copy doesn't have)
      if (!half || (this.now() - t.date < STALE && !(got?.time <= t.time))) times.set(key(t), t);
      // what a time was before: only known for the ones set while the screen was open
      else if (got && got.time < t.time - 5e-4) this.was.set(key(t), t.time);
    }
    this.reads++;
    Object.assign(this, { list: [...times.values()].sort((a, b) => (b.date || 0) - (a.date || 0)), stats: d.stats || this.stats, error: null });
  }
  // → what's on the screen about ksf, or null: nobody said who they are, or their Steam account isn't known
  view() {
    const steam = this.settings.get("me")?.steam || null, now = this.now();
    if (steam !== this.steam) this.#forget(steam);
    if (!steam) return null;
    this.#look("servers", SERVERS, (s) => this.#servers(s));
    this.#look("times", this.reads === 1 ? AGAIN : this.on ? PLAYING : /hasn't played|haven't played/.test(this.error || "") ? NEVER : AWAY, (s) => this.#times(s));
    const list = this.list || [], { on, stats } = this;
    // (a full run brings its last stage's time in the same moment: the run is what counts)
    const last = list.find((t) => t.track === "main" && t.date >= list[0].date - 10000) || list[0] || null;
    const set = list.filter((t) => t.date && now - t.date < 24 * 3600000), s = session([], set, now), tonight = isTonight(s, now);
    const thin = (t) => ({ map: t.map, track: t.track, time: t.time, label: t.label, vsWr: t.wr, vsPb: this.was.has(`${t.map} ${t.track}`) ? Math.round((t.time - this.was.get(`${t.map} ${t.track}`)) * 1000) / 1000 : null });
    return {
      at: Math.max(this.seen, last?.date || 0), ready: !!this.list, error: this.list ? null : this.error,
      on: on && { ...this.#onMap(on, list), server: on.name, map: on.map, tier: on.tier, players: on.players, left: on.until == null ? null : Math.max(0, Math.round((on.until - now) / 60000)) },
      last: last && { ...thin(last), date: last.date, fresh: tonight },
      session: tonight ? { pbs: s.pbs.filter((t) => t.track === "main").length, parts: s.pbs.filter((t) => t.track !== "main").length, bests: s.pbs.slice(0, 5).map(thin) } : null,
      stats: stats && { points: stats.points ?? null, rank: stats.globalRank?.rank ?? null },
    };
  }
  // the map I'm on right now and my pb there, for discord (src/discord.js), or null. My times are only asked for while I'm on one
  here() {
    const steam = this.settings.get("me")?.steam || null;
    if (steam !== this.steam) this.#forget(steam);
    if (!steam) return null;
    this.#look("servers", this.on ? SERVERS : JOINING, (s) => this.#servers(s));
    const { on } = this;
    if (!on) return null;
    this.#look("times", this.reads === 1 ? AGAIN : PLAYING, (s) => this.#times(s));
    const { known, pb } = this.#onMap(on, this.list || []);
    return { map: on.map, tier: on.tier, server: on.name, since: on.joined, minutes: Math.max(0, Math.floor((this.now() - on.joined) / 60000)), known, pb, kind: on.kind, players: on.players, rank: this.stats?.globalRank?.rank ?? null };
  }
  // my times on the map that's being played
  #onMap(on, list) {
    if (!this.list) return { known: false };
    const here = list.filter((t) => t.map === on.map), main = here.find((t) => t.track === "main"), stages = on.stages ? here.filter((t) => t.track[0] === "s") : [], bonuses = here.filter((t) => t.track[0] === "b");
    const worst = stages.filter((t) => t.wr > 0).sort((a, b) => b.wr - a.wr)[0];
    return {
      known: true, pb: main ? { time: main.time, label: main.label, vsWr: main.wr, runs: main.runs } : null,
      stages: on.stages ? [Math.min(stages.length, on.stages), on.stages] : null, bonuses: on.bonuses ? [Math.min(bonuses.length, on.bonuses), on.bonuses] : null,
      worst: worst ? { track: worst.track, vsWr: worst.wr } : null,
    };
  }
}
// which game it's about now: the one picked, else the server I'm on, else where I played last
export function gameNow(picked, k, lastRun, now = Date.now()) {
  if (picked === "momentum" || !k) return picked === "ksf" ? "ksf" : "momentum";
  if (picked === "ksf" || k.on) return "ksf";
  return k.at > (lastRun || 0) && now - k.at < 12 * 3600000 ? "ksf" : "momentum";
}
