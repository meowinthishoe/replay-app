// Pictures of ksf's maps. ksf only has them as big screenshots, and the site's pages ask for small ones from Vercel's
// picture service (/_vercel/image), which the site's owner pays for: here they're made small on this computer, once.
import { readFile } from "node:fs/promises";

const FROM = /^https:\/\/ksf\.surf\/images\/([\w.-]{1,80})\.jpe?g$/i, WIDTHS = [256, 640], MOST = 15 * 1024 * 1024;

// the address asked for → { url, width, name (on disk) }, or null: not one of those
export function pictureAsked(url) {
  const from = url.searchParams.get("url") || "", map = FROM.exec(from)?.[1], width = Number(url.searchParams.get("w"));
  return map && WIDTHS.includes(width) ? { url: from, width, name: `pictures/${map.toLowerCase()}-${width}.jpg` } : null;
}

export class Pictures {
  // files: src/files.js · fetch(url): from ksf · small(buffer, width): the picture that wide, as a JPEG
  constructor({ files, fetch, small }) {
    Object.assign(this, { files, fetch, small, busy: new Map(), last: Promise.resolve() });
  }
  // → a JPEG, or null: ksf has none of that map
  async get(url) {
    const want = pictureAsked(url);
    if (!want) return null;
    const kept = await this.files.find(want.name);
    if (kept) return readFile(kept);
    if (!this.busy.has(want.name)) this.busy.set(want.name, this.#make(want).finally(() => this.busy.delete(want.name)));
    return this.busy.get(want.name);
  }
  async #make({ url, width, name }) {
    const res = await this.fetch(url);
    if (!res.ok) return null;
    const big = Buffer.from(await res.arrayBuffer());
    if (!big.length || big.length > MOST) return null;
    // (one after the other, with room in between: the window's own process does this)
    const made = (this.last = this.last.catch(() => {}).then(() => new Promise((r) => setTimeout(r, 5))).then(() => this.small(big, width)));
    const jpeg = await made;
    if (!jpeg?.length) return null;
    await this.files.save(name, jpeg).catch((err) => console.error("couldn't keep a picture:", err.message));
    return jpeg;
  }
}
