// Everything that's only on this computer and can't be looked up again, in one file: whose app it is, goals, the players
// followed, notes, lists of maps, maps watched, the practice list, tonight's list, the notifications and the sidebar. For a new computer, or just in case.
import { mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isZone } from "./day.js";
import { REPLAY } from "./moments.js";
import { KEEPS } from "./notices.js";
import { cleanLook } from "./obs.js";
import { TIME } from "./quiet.js";
import { cleanNav } from "./sidebar.js";

const TYPE = "surf-backup", VERSION = 1;
export const PAGE_KEYS = ["surf-goals", "surf-points-system", "app-tonight-from", "app-points-plan", "app-level", "app-week-target", "app-sums-from", "app-challenge", "app-notices", "app-random", "app-tiers-game", "app-friends-game", "app-risk-game", "app-year-shows"]; // kept by the pages themselves
const HASH = /^[0-9a-f]{40}$/, MAP = /^[\w.-]{1,64}$/;

const is = {
  text: (v, most = 200) => typeof v === "string" && v.length <= most,
  num: Number.isFinite,
  list: (v, most, each) => Array.isArray(v) && v.length <= most && v.every((x) => x && each(x)),
  steam: (v) => v == null || /^7656\d{13}$/.test(v),
  picture: (v) => v == null || (typeof v === "string" && /^https:\/\//.test(v) && v.length < 500),
};
// what each part has to look like: a file can come from anywhere
const PARTS = {
  me: (v) => Number.isInteger(v.id) && is.text(v.alias, 64) && is.picture(v.avatar) && is.steam(v.steam),
  following: (v) => is.list(v, 30, (p) => (Number.isInteger(p.id) || p.steam) && is.steam(p.steam) && is.text(p.name, 64) && is.picture(p.avatar) && is.num(p.seen?.momentum) && is.num(p.seen?.ksf)),
  notes: (v) => !Array.isArray(v) && Object.entries(v).length <= 1000 && Object.entries(v).every(([map, n]) => MAP.test(map) && is.text(n?.text, 4000) && is.num(n.at)),
  practice: (v) => is.list(v, 60, (x) => is.text(x.id) && MAP.test(x.map) && /^\d+\/\d+$/.test(x.key) && is.text(x.label) && [x.goal, x.a, x.b, x.at].every(is.num) && /^[0-9a-f]{16}$/.test(x.run) && (x.wr == null || (HASH.test(x.wr.hash) && is.num(x.wr.time) && is.text(x.wr.label))) && (x.ghost == null || (HASH.test(x.ghost.hash) && ["next", "near"].includes(x.ghost.kind) && is.num(x.ghost.time) && is.text(x.ghost.label) && (x.ghost.secs == null || is.num(x.ghost.secs)))) && (x.done == null || (is.num(x.done.at) && is.num(x.done.secs)))),
  lists: (v) => is.list(v, 20, (l) => is.text(l.id, 20) && is.text(l.name, 40) && ["momentum", "ksf"].includes(l.game) && typeof l.alert === "boolean" && (l.records == null || typeof l.records === "boolean") && Array.isArray(l.maps) && l.maps.length <= 200 && l.maps.every((m) => MAP.test(m))),
  watch: (v) => Array.isArray(v) && v.length <= 200 && v.every((m) => MAP.test(m)),
  moments: (v) => is.list(v, 500, (m) => is.text(m.id, 20) && MAP.test(m.map) && REPLAY.test(m.replay) && is.num(m.t) && is.num(m.at) && is.text(m.text, 300) && (m.run == null || (is.num(m.run.time) && (m.run.date == null || is.num(m.run.date))))),
  tonight: (v) => is.num(v.at) && is.list(v.items, 8, (x) => MAP.test(x.map) && ["momentum", "ksf"].includes(x.game) && is.text(x.why)),
  alerts: (v) => !Array.isArray(v) && Object.values(v).every((x) => typeof x === "boolean"),
  nav: (v) => JSON.stringify(cleanNav(v)) === JSON.stringify({ pinned: v.pinned, hidden: v.hidden }),
  tags: (v) => !Array.isArray(v) && Object.entries(v).length <= 1000 && Object.entries(v).every(([map, t]) => MAP.test(map) && Number.isInteger(t?.stars) && t.stars >= 0 && t.stars <= 5 && Array.isArray(t.tags) && t.tags.length <= 10 && t.tags.every((x) => is.text(x, 24))),
  quiet: (v) => [v.on, v.game].every((x) => typeof x === "boolean") && TIME.test(v.from) && TIME.test(v.to),
  streak: (v) => typeof v.on === "boolean" && TIME.test(v.at),
  obs: (v) => JSON.stringify(cleanLook(v)) === JSON.stringify(v),
  serverTiers: (v) => Array.isArray(v) && v.length <= 8 && v.every((t) => Number.isInteger(t) && t >= 1 && t <= 8),
  serverMaps: (v) => Array.isArray(v) && v.length <= 30 && v.every((m) => MAP.test(m)),
  keepNotices: (v) => KEEPS.includes(v),
  dayZone: (v) => isZone(v),
};
const SINGLE = ["keepNotices", "dayZone"]; // (one number or word, not a list or the like)

// settings: src/settings.js · page: { key: text } of what the pages keep
export function backup(settings, page = {}, now = new Date()) {
  const parts = Object.fromEntries(Object.keys(PARTS).map((k) => [k, settings.get(k)]).filter(([, v]) => v != null));
  return `${JSON.stringify({ type: TYPE, version: VERSION, made: now.toISOString(), settings: parts, page: Object.fromEntries(PAGE_KEYS.filter((k) => typeof page[k] === "string").map((k) => [k, page[k]])) }, null, 2)}\n`;
}
// ── by itself, once a week ── the newest few, in a folder of their own
const WEEK = 7 * 86400000, KEPT = 5, OWN = /^surf backup (\d{4}-\d\d-\d\d)\.json$/;
export class Weekly {
  // make(): what goes in the file, or null: not right now (the pages' part needs a page)
  constructor({ dir, make, now = Date.now }) {
    Object.assign(this, { dir, make, now });
  }
  // the ones there are, the newest first
  async list() {
    return (await readdir(this.dir).catch(() => [])).filter((f) => OWN.test(f)).sort().reverse();
  }
  // → the file that was made, or null: there's one from this week, or it has to wait
  async check() {
    const day = new Date(this.now()).toLocaleDateString("en-CA"), last = (await this.list()).find((f) => OWN.exec(f)[1] <= day);
    // (a clock that was wrong once: one from the future doesn't count)
    if (last && Date.parse(day) - Date.parse(OWN.exec(last)[1]) < WEEK) return null;
    const text = await this.make();
    if (!text) return null;
    const file = join(this.dir, `surf backup ${day}.json`);
    await mkdir(this.dir, { recursive: true });
    await writeFile(`${file}.part`, text);
    await rename(`${file}.part`, file);
    for (const old of (await this.list()).filter((f) => OWN.exec(f)[1] <= day).slice(KEPT)) await rm(join(this.dir, old), { force: true });
    return file;
  }
}

// text: such a file → { settings, page, made, left: the parts that weren't right }
export function readBackup(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {}
  if (d?.type !== TYPE || !d.settings || typeof d.settings !== "object") throw new Error("that isn't a backup of this app");
  if (!(d.version <= VERSION)) throw new Error("that backup is from a newer version of the app: update this one first");
  const settings = {}, left = [];
  for (const [k, ok] of Object.entries(PARTS)) {
    if (d.settings[k] == null) continue;
    let fine = false;
    try {
      fine = (SINGLE.includes(k) || typeof d.settings[k] === "object") && !!ok(d.settings[k]);
    } catch {}
    if (fine) settings[k] = d.settings[k];
    else left.push(k);
  }
  const page = Object.fromEntries(PAGE_KEYS.filter((k) => is.text(d.page?.[k], 200000)).map((k) => [k, d.page[k]]));
  return { settings, page, made: is.text(d.made, 40) ? d.made : null, left };
}
