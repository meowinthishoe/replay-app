// How the site's owner has its pages set up (colours, the order of things, pictures of maps: /api/songs?surf=1). Only the
// site has that, and its pages ask for it every time one is opened. In the app it's asked for once a day and kept. The map of the
// day's tiers and picks (?surfDay=1) are kept the same way, but asked for more often: everybody should have the same map.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

const DAY = 86400000, AGAIN = 10 * 60000; // (AGAIN: when it couldn't be asked)

export class Look {
  // file: where it's kept · ask(): the site's answer, as text · every: ms it's good for · patience: ms to wait for a new answer
  // when there's an old one · changed(): the new one came after that, and says something else
  // what: what's asked, for when it can't be
  constructor({ file, ask, now = Date.now, every = DAY, patience = 0, changed = () => {}, what = "how the site is set up" }) {
    Object.assign(this, { file, ask, now, every, patience, changed, what, busy: null, failed: -Infinity });
    try {
      const { at, body } = JSON.parse(readFileSync(file, "utf8"));
      if (Number.isFinite(at) && body && typeof body === "object") this.kept = { at, body };
    } catch {}
  }
  #renew() {
    return (this.busy ??= (async () => {
      const body = JSON.parse(await this.ask());
      if (!body || typeof body !== "object" || body.error) throw new Error(body?.error || "no answer");
      this.kept = { at: this.now(), body };
      writeFileSync(`${this.file}.part`, JSON.stringify(this.kept));
      renameSync(`${this.file}.part`, this.file);
    })().catch((err) => {
      this.failed = this.now();
      console.error(`couldn't ask ${this.what}:`, err.message);
    }).finally(() => (this.busy = null)));
  }
  // → what the site said last, or null: never yet (then the pages keep to how they come)
  async get() {
    const old = !this.kept || this.now() - this.kept.at > this.every;
    if (old && this.now() - this.failed > AGAIN) {
      const asked = this.#renew(), before = this.kept;
      if (!before) await asked;
      else if (this.patience) {
        let timer;
        const late = await Promise.race([asked.then(() => false), new Promise((r) => (timer = setTimeout(r, this.patience, true)))]);
        clearTimeout(timer);
        if (late) asked.then(() => JSON.stringify(this.kept.body) !== JSON.stringify(before.body) && this.changed());
      }
    }
    return this.kept?.body ?? null;
  }
}
