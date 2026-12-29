// The maps ported into Momentum Mod (src/port.js), and whether there's a newer version of one: Momentum has another file or
// other timer zones for it now, or Surfport makes other zones for ksf's map than it did. Looked at once a day, on this
// computer; the maps themselves are only downloaded when one is updated. They're listed under Surfport's box, with what's found
// (src/ported-page.js), with a notification the first time.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { toMomentum } from "../site/public/port/map-names.js";
import { listHere, zonesHere } from "./port-list.js";

const DAY = 86400000, FIRST = 3 * 60000, EVERY = 3600000, ASKED = 10 * 60000;
export const NAME = /^surf_[a-z0-9_-]{1,75}$/;
const MAPS = 500; // looked at in one go
export const fileOf = (game, map) => ({ bsp: join(game, "maps", `${map}.bsp`), zones: join(game, "maps", "zones", "local", `${map}.json`) });
export async function sha1Of(path) {
  const h = createHash("sha1");
  for await (const chunk of createReadStream(path)) h.update(chunk);
  return h.digest("hex");
}
// (Surfport writes in when it made them: the same zones made again aren't others)
export const sameAs = (zones) => createHash("sha1").update(String(zones).replace(/"dataTimestamp":\d+/, "")).digest("hex");

// ── the look itself (src/worker.js) ──
// maps: [{ map, at, zones: the hash of the ones it was put there with, alt: Momentum's version of it by its other name, last
// time, made: { key, zones }: what Surfport made of it last time }]
// catalog: name → [hash, size, packed] of ksf's file · porter: changes when Surfport does · lookup(name): Momentum's
// released map, or null · make(name, path, entry): the zones Surfport makes for the file there now, as sameAs()
// by: the porter it was put there by: what that one makes of it is what's there
// → [{ map, state, own, alt, made, sign }], state: "same", "map" (Momentum has another file), "zones" (other zones, theirs or
// Surfport's), "release" (Momentum has it now), null: couldn't be looked at (failed: that can be another time) · own: the zones there aren't the ones that were put there
export async function look({ game, maps }, { catalog, porter, lookup, make }) {
  const out = [];
  for (const m of maps.slice(0, MAPS)) {
    const at = fileOf(game, m.map), x = { map: m.map, state: null, own: false, alt: m.alt, made: m.made };
    out.push(x);
    try {
      const zones = await sha1Of(at.zones), theirs = await lookup(m.map);
      x.own = zones !== m.zones;
      if (theirs) {
        const bsp = await stat(at.bsp), key = `${bsp.size}:${Math.round(bsp.mtimeMs)}`;
        // (a file that hasn't changed isn't read again)
        const hash = m.made?.key === key ? m.made.bsp : await sha1Of(at.bsp);
        x.made = { key, bsp: hash };
        x.state = hash !== theirs.bsp ? "map" : zones !== theirs.zones ? "zones" : "same";
        x.sign = `${theirs.bsp}${theirs.zones}`;
        continue;
      }
      const entry = catalog.get(m.map);
      if (!entry) continue;
      const other = toMomentum(m.map), alt = other === m.map ? null : (await lookup(other))?.id ?? null;
      x.alt = alt;
      if (alt && m.alt !== undefined && m.alt !== alt && !(await stat(fileOf(game, other).bsp).catch(() => null))) {
        Object.assign(x, { state: "release", as: other, sign: "release", alt: m.alt });
        continue;
      }
      if (m.by === porter) {
        x.state = "same";
        continue;
      }
      const bsp = await stat(at.bsp), key = `${bsp.size}:${Math.round(bsp.mtimeMs)}:${porter}`;
      x.made = m.made?.key === key ? m.made : { key, zones: await make(m.map, at.bsp, entry) };
      x.state = !x.made.zones || x.made.zones === sameAs(await readFile(at.zones, "utf8")) ? "same" : "zones";
      x.sign = x.made.zones;
    } catch (err) {
      x.failed = true;
      console.error(`couldn't look for a newer ${m.map}:`, err.message);
    }
  }
  return out;
}

// ── what's kept, and when it's looked at (src/main.js) ──
export class Ported {
  // game(): the game's folder, or null · known(): the names of ksf's maps · look(what): the above · tell: a notification
  // by: which Surfport this is
  constructor({ settings, game, known, by = async () => null, look, tell, now = Date.now }) {
    Object.assign(this, { settings, game, known, by, look, tell, now, busy: null, updating: null });
  }
  start() {
    const go = () => this.check().catch((err) => console.error("couldn't look at the ported maps:", err.message));
    setTimeout(go, FIRST).unref?.();
    setInterval(go, EVERY).unref?.();
  }
  get #kept() {
    return this.settings.get("ported") || {};
  }
  get #news() {
    return this.settings.get("portedNews") || { at: 0, maps: [], told: [] };
  }
  // a map was just put into the game (or was there already, the same)
  async put(map, game) {
    const zones = await sha1Of(fileOf(game, map).zones).catch(() => null), { [map]: _was, ...rest } = this.#kept, news = this.#news;
    if (this.updating?.map === map) this.updating = null;
    if (zones) this.settings.set({ ported: { ...rest, [map]: { at: this.now(), zones, by: await this.by().catch(() => null) } }, portedNews: { ...news, maps: news.maps.filter((x) => x.map !== map && x.as !== map) } });
  }
  // the ones that are there: with their zones, and ksf's or put there by the app
  async list() {
    const game = await this.game();
    if (!game) return { game: null, maps: [] };
    const files = (await readdir(join(game, "maps", "zones", "local")).catch(() => [])).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((m) => NAME.test(m));
    const bsps = new Set((await readdir(join(game, "maps")).catch(() => [])).filter((f) => f.endsWith(".bsp")).map((f) => f.slice(0, -4))), kept = this.#kept, known = files.length ? await this.known() : new Set();
    return { game, maps: files.filter((m) => bsps.has(m) && (kept[m] || known.has(m))).sort().map((map) => ({ map, ...kept[map] })) };
  }
  // once a day, or now
  check({ now = false } = {}) {
    if (!now && (this.settings.get("alerts")?.ports === false || this.now() - this.#news.at < DAY)) return Promise.resolve();
    return (this.busy ??= this.#check().finally(() => (this.busy = null)));
  }
  async #check() {
    const { game, maps } = await this.list();
    const found = maps.length ? await this.look({ game, maps }) : [], kept = { ...this.#kept }, before = this.#news;
    for (const x of found) {
      const was = kept[x.map] || {};
      // (it can have been put there again meanwhile)
      if (was.zones === maps.find((m) => m.map === x.map).zones) kept[x.map] = { ...was, ...(x.alt !== undefined && { alt: x.alt }), ...(x.made && { made: x.made }) };
    }
    const news = found.filter((x) => x.state && x.state !== "same").map(({ map, state, own, as, sign }) => ({ map, state, own, ...(as && { as }), sign: `${map}:${sign}` }));
    // (what couldn't be looked at stays as it was)
    const failed = found.filter((x) => x.failed).length, missed = new Set(found.filter((x) => !x.state).map((x) => x.map)), all = [...news, ...before.maps.filter((x) => missed.has(x.map))];
    const fresh = news.filter((x) => !x.own && !before.told.includes(x.sign));
    // (none of them could be: that's no look, and it's tried again in an hour instead of tomorrow)
    this.settings.set({ ported: kept, portedNews: { at: failed && failed === found.length ? before.at : this.now(), failed, maps: all, told: [...before.told.filter((s) => all.some((x) => x.sign === s)), ...fresh.map((x) => x.sign)] } });
    if (fresh.length && this.settings.get("alerts")?.ports !== false) this.tell({ kind: "ports", title: fresh.length === 1 ? `there's a newer ${fresh[0].map}` : `${fresh.length} maps you ported have a newer version`, body: `${fresh.length === 1 ? WHAT[fresh[0].state] : fresh.map((x) => x.map).join(", ").slice(0, 200)}\npress to update`, open: "/port" });
  }
  // what to do, if anything → what the page shows
  // check: look now · update: a map, which may be replaced without asking for the next ten minutes
  async view({ check, update } = {}) {
    if (check) await this.check({ now: true });
    const { maps, game } = await this.list(), news = this.#news, there = new Set(maps.map((m) => m.map)), list = news.maps.filter((x) => there.has(x.map));
    if (update) {
      const x = list.find((x) => x.map === update);
      if (x) this.updating = { map: x.as || x.map, own: x.own, at: this.now() };
    }
    return { found: !!game, n: maps.length, maps: maps.map(({ map, at = null }) => ({ map, at })), at: news.at, failed: Math.min(news.failed || 0, maps.length), busy: !!this.busy, news: list.map(({ map, state, own, as }) => ({ map, state, own, as, what: WHAT[state] })) };
  }
  // is this one being updated, by a press of its button? (zones somebody made or changed themselves are always asked about)
  may(map) {
    const u = this.updating;
    return !!u && u.map === map && !u.own && this.now() - u.at < ASKED;
  }
}
export const WHAT = { map: "momentum mod has a newer version of the map", zones: "it has newer timer zones", release: "momentum mod has the map itself now, so your times on it count" };

// ── what the look needs, from Surfport's own code ──
const PORT = new URL("../site/public/port/", import.meta.url);
export async function version() {
  const h = createHash("sha1");
  for (const f of [new URL("engine.js", PORT), new URL("zones.json", PORT), new URL("more-zones.json", import.meta.url)]) h.update(await readFile(f));
  return h.digest("hex").slice(0, 12);
}
// the names of ksf's maps it knows
export const names = async () => new Set((await listHere()).split("\n").slice(1).map((l) => l.split(",")[0]).filter((n) => NAME.test(n)));
// Surfport adds these to a map's boosters, and what a trigger does says what it's for: they're blanked out for the look
const ADDED = '"OnEndTouch" "!self,Disable,,0,-1"\n"OnEndTouch" "!self,Enable,,1,-1"\n';
export function unfixed(bsp) {
  const from = bsp.readInt32LE(8), length = bsp.readInt32LE(12), text = bsp.toString("latin1", from, from + length);
  if (text.includes(ADDED)) bsp.write(text.replaceAll(ADDED, " ".repeat(ADDED.length - 1) + "\n"), from, "latin1");
  return new Uint8Array(bsp.buffer, bsp.byteOffset, bsp.length);
}
export async function porter({ get, API }) {
  const engine = await import("../site/public/port/engine.js"), sets = await zonesHere();
  const catalog = engine.parseCatalog(await listHere()), had = new Map();
  return {
    catalog, porter: await version(),
    async lookup(name) {
      if (!had.has(name)) had.set(name, await get(`${API}/maps/${name}?expand=currentVersion`).then((d) => (d?.name === name && d.status === 0 && d.currentVersion ? { id: d.currentVersion.id, bsp: d.currentVersion.bspHash, zones: d.currentVersion.zoneHash } : null), (err) => (err.status === 404 ? null : Promise.reject(err))));
      return had.get(name);
    },
    // Surfport itself, with the file that's there in place of a download, and nothing on Momentum
    async make(name, path, [hash, size]) {
      const bsp = unfixed(await readFile(path)), real = globalThis.fetch;
      globalThis.fetch = async (url, init) => (String(url).startsWith(engine.MIRROR) ? new Response(new Uint8Array(1)) : String(url).startsWith("none:") ? new Response("", { status: 404 }) : real(url, init));
      try {
        const { parts } = await engine.build(name, {
          urls: { map: () => "none:", zones: () => "none:", bsp: () => "none:" }, catalog: async () => new Map([[name, [hash, size, 1]]]), proofs: async () => ({}), zoneSets: async (n) => sets[n] || null, ksfMap: async () => bsp,
        });
        // (the ZIP isn't packed: the zones are a piece of it)
        const zones = parts.find((p) => p.length > 20 && p[0] === 123 && /^\{"formatVersion"/.test(Buffer.from(p.subarray(0, 20)).toString()));
        return zones ? sameAs(Buffer.from(zones)) : null;
      } finally {
        globalThis.fetch = real;
      }
    },
  };
}
