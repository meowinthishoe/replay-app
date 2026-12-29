// The notifications there were (/surf?notifications), also the ones that were kept back, in a file of their own.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

export const KEEPS = [50, 100, 200, 500, 1000]; // how many can be kept (settings.keepNotices)
const MOST = 1000;
const text = (v, most) => String(v ?? "").slice(0, most);
// what one is about, for the ones from before that was kept with them (1.25.1): by what it says
export function kindOf({ title = "", body = "", open }) {
  if (/^goal done/.test(title)) return "goals";
  if (/^new map: |^\d+ new maps on momentum/.test(title)) return "maps";
  if (/^you lost \d+ top places|^your record on |^you're out of the top 10/.test(title)) return "places";
  if (/^new record on |^\d+ new records on /.test(title)) return "records";
  if (/^\d+ days in a row/.test(title)) return "streak";
  if (/^\/surf\?my-replays/.test(open || "")) return / · (?:the wr!|new pb)$/.test(title) ? "pbs" : "runs";
  if (/^practiced: /.test(title)) return "runs";
  if (/^\/port/.test(open || "")) return "ports";
  if (/^\/surf\?following/.test(open || "")) return / (?:is|are) on ksf$/.test(title) ? "friends" : / beat your time on |^\d+ new pbs$/.test(title) && / beat your time/.test(`${title}\n${body}`) ? "beat" : "people";
  return / on ksf/.test(title) ? "servers" : "other";
}
export class Notices {
  // most(): how many are kept
  constructor({ file, now = Date.now, most = () => 200 }) {
    Object.assign(this, { file, now, most, list: [], seen: 0 });
    try {
      const d = JSON.parse(readFileSync(file, "utf8"));
      if (Array.isArray(d.list)) Object.assign(this, { list: d.list.slice(0, MOST), seen: Number(d.seen) || 0 });
    } catch {}
  }
  #save() {
    try {
      writeFileSync(`${this.file}.part`, JSON.stringify({ seen: this.seen, list: this.list }));
      renameSync(`${this.file}.part`, this.file);
    } catch (err) {
      console.error("couldn't keep the notifications:", err.message);
    }
  }
  // open: the page it leads to · quiet: it was kept back · kind: what it's about (src/notices-page.js KINDS)
  add({ title, body = "", open = null, quiet = false, kind = null }) {
    this.list = [{ at: this.now(), title: text(title, 200), body: text(body, 500), open: /^\/(?:surf|port)(?:[/?]|$)/.test(open || "") ? open : null, quiet: !!quiet, ...(kind && { kind }) }, ...this.list].slice(0, this.keeps);
    this.#save();
  }
  get keeps() {
    const n = this.most();
    return KEEPS.includes(n) ? n : 200;
  }
  get unseen() {
    return this.list.filter((n) => n.at > this.seen).length;
  }
  // what there is to show, and it's seen then · clear: all of it goes
  view({ clear = false } = {}) {
    if (clear) this.list = [];
    // (fewer are kept now: the older ones only go when another one comes, so picking the wrong number loses nothing)
    const { keeps } = this, list = this.list.slice(0, keeps).map((n) => ({ ...n, kind: n.kind || kindOf(n), isNew: n.at > this.seen }));
    if (clear || this.unseen) {
      this.seen = this.now();
      this.#save();
    }
    return { list, keeps };
  }
}
