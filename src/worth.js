// What a time is worth on Momentum before I've done it: its place on the leaderboard, looked up in a few pages of it.
// For "what if" on a map's page and my best possible times. And how fast a record left the start (src/speed.js). In the
// stats process (src/worker.js).
import { placeFor } from "./both.js";

const API = "https://api.momentum-mod.org/v1/maps", TRACK = "gamemode=1&trackType=0&trackNum=1&style=0", PAGE = 100;
const KEPT = 10 * 60000, MOST = 400; // a page of a leaderboard: for several times on one map

export class Worth {
  // get(address): an answer of Momentum's · me: my ID there, or null
  constructor({ get, me = null, now = Date.now }) {
    Object.assign(this, { get, me, now, kept: new Map() });
  }
  #once(url) {
    const had = this.kept.get(url);
    if (had && this.now() - had.at < KEPT) return had.d;
    const d = this.get(url);
    this.kept.delete(url);
    this.kept.set(url, { at: this.now(), d });
    d.catch(() => this.kept.get(url)?.d === d && this.kept.delete(url));
    if (this.kept.size > MOST) this.kept.delete(this.kept.keys().next().value);
    return d;
  }
  async idOf(map) {
    return (await this.#once(`${API}/${encodeURIComponent(map)}`)).id;
  }
  async #page(id, n) {
    const d = await this.#once(`${API}/${id}/leaderboard?${TRACK}&take=${PAGE}&skip=${n * PAGE}`);
    return { total: d.totalCount || 0, times: (d.data || []).map((e) => e.time) };
  }
  // how many have finished it, and the record: { total, wr }
  async board(id) {
    const { total, times } = await this.#page(id, 0);
    return { total, wr: times[0] ?? null };
  }
  // the time at a place, or null: there are fewer runs than that
  async timeAt(id, rank) {
    return (await this.#page(id, Math.floor((rank - 1) / PAGE))).times[(rank - 1) % PAGE] ?? null;
  }
  // the times at these places, [{ id, rank }], as far as they're in by then: "late" is still being looked up (asking again
  // gets the same question's answer), "failed" couldn't be
  async timesAt(asks, limit = 3000) {
    let timer;
    const late = new Promise((ok) => (timer = setTimeout(ok, limit, "late")));
    return Promise.all(asks.map(({ id, rank }) => Promise.race([this.timeAt(id, rank).catch(() => "failed"), late]))).finally(() => clearTimeout(timer));
  }
  // my own place there: { time, rank }, or null
  async mine(id) {
    const [e] = this.me == null ? [] : (await this.#once(`${API}/${id}/leaderboard?${TRACK}&userIDs=${this.me}`)).data || [];
    return e ? { time: e.time, rank: e.rank } : null;
  }
  // → { rank, total, wr, mine: my place now, or null }: where I'd be with this time instead of the one I have
  async place(id, secs) {
    const mine = await this.mine(id), better = mine && secs < mine.time;
    const { rank, total, wr } = await placeFor(secs, (n) => this.#page(id, n), better ? mine.rank : null);
    return { rank: better || !mine ? rank : Math.max(1, rank - 1), total: total + (mine ? 0 : 1), wr, mine };
  }
}
