// The notifications there were (/surf?notifications), also the ones that were kept back, in a file of their own.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

const MOST = 200;
const text = (v, most) => String(v ?? "").slice(0, most);
export class Notices {
  constructor({ file, now = Date.now }) {
    Object.assign(this, { file, now, list: [], seen: 0 });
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
  // open: the page it leads to · quiet: it was kept back
  add({ title, body = "", open = null, quiet = false }) {
    this.list = [{ at: this.now(), title: text(title, 200), body: text(body, 500), open: /^\/(?:surf|port)(?:[/?]|$)/.test(open || "") ? open : null, quiet: !!quiet }, ...this.list].slice(0, MOST);
    this.#save();
  }
  get unseen() {
    return this.list.filter((n) => n.at > this.seen).length;
  }
  // what there is to show, and it's seen then · clear: all of it goes
  view({ clear = false } = {}) {
    if (clear) this.list = [];
    const list = this.list.map((n) => ({ ...n, isNew: n.at > this.seen }));
    if (clear || this.unseen) {
      this.seen = this.now();
      this.#save();
    }
    return { list };
  }
}
