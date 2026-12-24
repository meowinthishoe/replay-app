// How the site's owner has its pages set up (colours, the order of things, pictures of maps: /api/songs?surf=1). Only the
// site has that, and its pages ask for it every time one is opened. In the app it's asked for once a day and kept.
import { readFileSync, renameSync, writeFileSync } from "node:fs";

const DAY = 86400000, AGAIN = 10 * 60000; // (AGAIN: when it couldn't be asked)

export class Look {
  // file: where it's kept · ask(): the site's answer, as text
  constructor({ file, ask, now = Date.now }) {
    Object.assign(this, { file, ask, now, busy: null, failed: -Infinity });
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
      console.error("couldn't ask how the site is set up:", err.message);
    }).finally(() => (this.busy = null)));
  }
  // → what the site said last, or null: never yet (then the pages keep to how they come)
  async get() {
    const old = !this.kept || this.now() - this.kept.at > DAY;
    if (old && this.now() - this.failed > AGAIN) {
      const asked = this.#renew();
      if (!this.kept) await asked;
    }
    return this.kept?.body ?? null;
  }
}
